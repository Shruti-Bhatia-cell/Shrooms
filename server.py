"""Local Pahadi Mushrooms storefront and JSON API, Python 3.11+."""
import base64
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import time
import webbrowser
import sys
from contextlib import closing
from datetime import datetime, timedelta, timezone, date
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from catalog import CATEGORIES, initial_products

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
DATA = Path(os.environ.get('PAHADI_DATA', ROOT / 'private'))
ADMIN = 'admin@pahadi.local'
IST = timezone(timedelta(hours=5, minutes=30))
STAGES = ['Received', 'Preparing', 'Ready', 'Dispatched', 'Completed', 'Cancelled']
INITIAL_TEAM = [
    (1, 'Sukh Ram', 'Oyster grower', 'Growers'),
    (2, 'Sunita', 'Button mushroom grower', 'Growers'),
    (4, 'Ram Swaroop', 'Enoki grower', 'Growers'),
    (6, 'Deepshika', 'Wood ear grower', 'Growers'),
    (8, 'Rumi Devi', 'Shiitake grower', 'Growers'),
    (3, 'Urmi & Ranjan', 'Mushroom chips', 'Product teams'),
    (5, 'Geeta, Meenu & Sukh Devi', 'Pickle kitchen', 'Product teams'),
    (7, 'Shreya & Seema', 'Cookie bakers', 'Product teams'),
    (9, 'Rahul', 'Drying & milling', 'Product teams'),
]

def database():
    db = sqlite3.connect(DATA / 'store.sqlite3', timeout=8)
    db.row_factory = sqlite3.Row
    return db

def password_hash(password, salt=None):
    salt = salt or secrets.token_hex(16)
    return salt + ':' + hashlib.pbkdf2_hmac('sha256', password.encode(), salt.encode(), 600000).hex()

def initialize():
    (DATA / 'photos').mkdir(parents=True, exist_ok=True)
    with closing(database()) as db, db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,email TEXT UNIQUE,password TEXT,role TEXT);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user INTEGER,expires INTEGER);
        CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY, data TEXT);
        CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY,user INTEGER,created TEXT,details TEXT,
            items TEXT,total INTEGER,status TEXT,plan TEXT,note TEXT,request TEXT UNIQUE);
        CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY,created TEXT,name TEXT,email TEXT,message TEXT);
        CREATE TABLE IF NOT EXISTS attempts(email TEXT,stamp INTEGER);
        CREATE TABLE IF NOT EXISTS team(id INTEGER PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL,
            section TEXT NOT NULL, image TEXT NOT NULL, visible INTEGER NOT NULL DEFAULT 1);
        """)
        if not db.execute("SELECT 1 FROM team").fetchone():
            db.executemany('INSERT INTO team(name,role,section,image) VALUES(?,?,?,?)',
                           [(name, role, section, f'/images/Team{photo}.jpg')
                            for photo, name, role, section in INITIAL_TEAM])
        if not db.execute("SELECT 1 FROM users WHERE role='admin'").fetchone():
            password = secrets.token_urlsafe(16)
            db.execute("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'admin')",
                       ('Farm admin', ADMIN, password_hash(password)))
            (DATA / 'admin-login.txt').write_text(
                f'Pahadi Mushrooms local admin\nEmail: {ADMIN}\nPassword: {password}\n'
                'Change this password in the admin dashboard. Keep this file private.\n')
        if not db.execute("SELECT 1 FROM products").fetchone():
            db.executemany('INSERT INTO products(data) VALUES(?)', [(json.dumps(p),) for p in initial_products()])

class Problem(Exception):
    def __init__(self, msg, status=400):
        self.status = status
        super().__init__(msg)

def check(condition, message, status=400):
    if not condition:
        raise Problem(message, status)

def field(data, key, label, limit=100, minimum=1):
    value = data.get(key, '')
    check(isinstance(value, str) and len(value.strip()) >= minimum, f'Enter {label}.')
    check(len(value.strip()) <= limit, f'Please keep {label} within {limit} characters.')
    return value.strip()

def email_of(data):
    email = field(data, 'email', 'an email address', 254).lower()
    check(re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email), 'Enter a valid email address.')
    return email

def day(value, required=False):
    if not required and value == '':
        return ''
    try:
        return date.fromisoformat(value).isoformat()
    except (ValueError, TypeError):
        raise Problem('Select a valid date.')

def products(db):
    return [dict(json.loads(r['data']), id=r['id']) for r in db.execute('SELECT * FROM products ORDER BY id')]

def save_product(db, d):
    record = {}
    for key, label, size in [('name', 'a product name', 80), ('description', 'a product description', 700)]:
        record[key] = field(d, key, label, size)
    check(d.get('category') in CATEGORIES, 'Choose a category.')
    check(d.get('stock') in ('available', 'out', 'scheduled'), 'Choose a stock status.')
    record.update(category=d['category'], featured=d.get('featured') is True, stock=d['stock'], availableOn='')
    if d['stock'] == 'scheduled':
        record['availableOn'] = day(d.get('availableOn'), True)
        check(record['availableOn'] > datetime.now(IST).date().isoformat(), 'Choose a future restock date.')
    packs = d.get('packs')
    check(isinstance(packs, dict) and 1 <= len(packs) <= 12, 'Provide at least one pack and price.')
    if record['category'] == CATEGORIES[0]:
        check(set(packs) == {'250 g','500 g','1 kg'}, 'Set prices for all three fresh weights.')
    for size, price in packs.items():
        check(re.fullmatch(r'[\w .-]{1,30}', size) and size.strip() and size != '__proto__', 'Use a short pack size such as 50 g.')
        check(type(price) is int and 1 <= price <= 100000, 'Prices must be whole rupees from ₹1 to ₹1,00,000.')
    record['packs'] = packs
    pid = d.get('id')
    previous = ''
    if pid is not None:
        check(type(pid) is int, 'Invalid product.')
        row = db.execute('SELECT data FROM products WHERE id=?', (pid,)).fetchone()
        check(row, 'Product no longer exists.', 404)
        previous = json.loads(row[0])['image']
    record['image'] = save_photo(d, previous)
    if pid is None:
        pid = db.execute('INSERT INTO products(data) VALUES(?)', (json.dumps(record),)).lastrowid
    else:
        db.execute('UPDATE products SET data=? WHERE id=?', (json.dumps(record),pid))
    return dict(record, id=pid)

def save_photo(d, previous):
    photo = d.get('image', previous)
    check(isinstance(photo, str), 'Choose a JPG, PNG or WebP photo.')
    if photo and photo != previous:
        check(isinstance(photo, str) and ',' in photo, 'Choose a JPG, PNG or WebP photo.')
        header, encoded = photo.split(',', 1)
        try:
            raw = base64.b64decode(encoded, validate=True)
        except ValueError:
            raise Problem('Could not read the photo.')
        check(len(raw) <= 5*1024**2, 'Use a photo smaller than 5 MB.')
        ext = next((fmt for fmt, magic in [('jpg', b'\xff\xd8\xff'), ('png', b'\x89PNG\r\n\x1a\n'), ('webp',b'RIFF')]
                    if raw.startswith(magic)), None)
        check(ext and (ext != 'webp' or raw[8:12] == b'WEBP'), 'Choose a JPG, PNG or WebP photo.')
        filename = secrets.token_hex(16) + '.' + ext
        (DATA / 'photos' / filename).write_bytes(raw)
        photo = '/photos/' + filename
    return photo

def list_team(db, admin=False):
    rows = db.execute("SELECT * FROM team WHERE visible=1 OR ? ORDER BY section='Growers' DESC, id", (bool(admin),))
    return [dict(row, visible=bool(row['visible'])) for row in rows]

def save_member(db, data):
    name = field(data, 'name', 'a member or team name', 120)
    role = field(data, 'role', 'a role or speciality', 100)
    section = data.get('section')
    check(section in ('Growers', 'Product teams'), 'Choose a team section.')
    visible = data.get('visible', True)
    check(type(visible) is bool, 'Choose whether to display this profile.')
    member_id = data.get('id')
    previous = ''
    if member_id is not None:
        check(type(member_id) is int, 'Invalid profile.')
        row = db.execute('SELECT image FROM team WHERE id=?', (member_id,)).fetchone()
        check(row, 'Team profile not found.', 404)
        previous = row['image']
    values = (name, role, section, save_photo(data, previous), visible)
    if member_id is None:
        db.execute('INSERT INTO team(name,role,section,image,visible) VALUES(?,?,?,?,?)', values)
    else:
        db.execute('UPDATE team SET name=?,role=?,section=?,image=?,visible=? WHERE id=?', (*values, member_id))
    return list_team(db, admin=True)

def order(db, user, data, now):
    request = field(data, 'request', 'an order reference', 80)
    db.execute('BEGIN IMMEDIATE')
    existing = db.execute('SELECT id FROM orders WHERE user=? AND request=?', (user['id'], request)).fetchone()
    if existing:
        return dict(existing)
    details = {k:field(data, k, label, limit, n) for k,label,limit,n in [
        ('name','your full name',100,2), ('phone','a mobile number',15,1), ('address','a street address',250,5),
        ('city','your city or town',80,2), ('state','a state',80,2), ('pin','a PIN code',6,1)]}
    details['email'] = user['email']
    check(re.fullmatch(r'[6-9][0-9]{9}', details['phone']), 'Enter a 10-digit Indian mobile number.')
    check(re.fullmatch(r'[1-9][0-9]{5}', details['pin']), 'Enter a valid 6-digit PIN code.')
    lines = data.get('items')
    check(isinstance(lines, list) and 1 <= len(lines) <= 100, 'Check your cart before ordering.')
    catalog = {p['id']:p for p in products(db)}
    items, total = [], 0
    for line in lines:
        check(isinstance(line, dict) and type(line.get('id')) is int, 'Invalid item.')
        p = catalog.get(line['id'])
        size, qty = line.get('size'), line.get('qty')
        check(p and isinstance(size,str) and size in p['packs'], 'This pack has changed. Refresh your cart.', 409)
        check(p['stock']=='available' or (p['stock']=='scheduled' and p['availableOn'] <= now[:10]),
              p['name']+' is unavailable. Please update your cart.', 409)
        price = p['packs'][size]
        check(price == line.get('price'), 'Prices have changed. Please refresh and review your order.', 409)
        check(type(qty) is int and 1 <= qty <= 99, 'Enter a quantity between 1 and 99.')
        items.append(dict(id=p['id'], name=p['name'], size=size, qty=qty, price=price))
        total += qty*price
    result = db.execute("INSERT INTO orders(user,created,details,items,total,status,plan,note,request) VALUES(?,?,?,?,?,'Received','','',?)",
                        (user['id'], now, json.dumps(details), json.dumps(items), total, request))
    return {'id':result.lastrowid}

class Store(BaseHTTPRequestHandler):
    session_name = 'pahadi'

    def send(self, status, data, mime='application/json', cache=False):
        if mime == 'application/json':
            data = json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','public, max-age=86400' if cache else 'no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        if getattr(self, 'cookie', None):
            self.send_header('Set-Cookie', self.cookie)
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.handle_request(False)

    def do_POST(self):
        self.handle_request(True)

    def handle_request(self, post):
        try:
            host = self.headers.get('Host')
            check(host in (f'localhost:{self.server.server_port}', f'127.0.0.1:{self.server.server_port}'), 'Use the local shop address.', 403)
            path = urlsplit(self.path).path
            if not post and not path.startswith('/api/'):
                if path=='/':
                    path='/index.html'
                check(re.fullmatch(r'/(?:images/|photos/)?[A-Za-z0-9_-]+\.(?:html|js|css|svg|jpg|png|webp|woff2)', path),'Page not found.',404)
                file = (DATA if path.startswith('/photos/') else WEB) / path[1:]
                check(file.is_file(), 'File not found.', 404)
                mime = {'.js':'text/javascript','.svg':'image/svg+xml','.css':'text/css','.webp':'image/webp'}.get(file.suffix) or mimetypes.guess_type(file)[0]
                return self.send(200, file.read_bytes(), mime, mime.startswith('image/'))
            d = {}
            if post:
                check(self.headers.get('Origin',f'http://{host}')==f'http://{host}' and self.headers.get_content_type()=='application/json', 'Invalid request origin or format.', 403)
                size = int(self.headers.get('Content-Length','0'))
                check(0 < size <= 8*1024**2, 'Request too large or empty.', 413)
                d = json.loads(self.rfile.read(size))
                check(isinstance(d, dict), 'Invalid form.')
            with closing(database()) as db, db:
                response = self.api(db, path, post, d)
            self.send(200,response)
        except Problem as e:
            self.send(e.status, {'error':str(e)})
        except (ValueError, OverflowError, RecursionError):
            self.send(400, {'error':'Please check the submitted values.'})
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        except Exception:
            import traceback
            traceback.print_exc()
            self.send(500, {'error':'The shop could not complete this request. Try again shortly.'})

    def api(self, db, path, post, d):
        now = datetime.now(IST).isoformat(timespec='seconds')
        cookies = SimpleCookie(self.headers.get('Cookie',''))
        sid = cookies[self.session_name].value if self.session_name in cookies else ''
        user = db.execute('SELECT id,name,email,role FROM users JOIN sessions ON id=user WHERE token=? AND expires>?',
                          (sid,time.time())).fetchone()
        admin = user and user['role']=='admin'
        if path=='/api/shop' and not post:
            return dict(products=products(db), team=list_team(db,admin), user=dict(user) if user else None,
                        categories=CATEGORIES, today=now[:10], stages=STAGES)
        if post and path=='/api/feedback':
            db.execute('INSERT INTO feedback(created,name,email,message) VALUES(?,?,?,?)',
                (now,field(d,'name','your name'),email_of(d),field(d,'message','your feedback',1500,3)))
            return {'ok':True}
        if post and path in ('/api/register','/api/login','/api/admin-login'):
            email = email_of(d)
            password = d.get('password')
            check(isinstance(password,str) and 1 <= len(password) <= 128, 'Enter your password (up to 128 characters).')
            db.execute('DELETE FROM attempts WHERE stamp<?',(time.time()-300,))
            check(db.execute('SELECT COUNT(*) FROM attempts WHERE email=?',(email,)).fetchone()[0]<10, 'Too many attempts. Wait five minutes and try again.',429)
            person = db.execute('SELECT * FROM users WHERE email=?',(email,)).fetchone()
            if path=='/api/register':
                check(not person,'This email is already registered. Please sign in.',409)
                check(len(password.strip())>=8,'Use at least 8 characters for your password.')
                uid = db.execute("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'customer')",
                                 (field(d,'name','your name',100,2),email,password_hash(password))).lastrowid
            else:
                value = password_hash(password,person['password'].split(':')[0] if person else None)
                if not person or not hmac.compare_digest(value,person['password']) or (person['role']=='admin') != (path=='/api/admin-login'):
                    db.execute('INSERT INTO attempts VALUES(?,?)',(email,time.time()))
                    db.commit()
                    raise Problem('Email or password is incorrect for this login.',401)
                uid = person['id']
            token = secrets.token_urlsafe(32)
            db.execute('DELETE FROM attempts WHERE email=?',(email,))
            db.execute('DELETE FROM sessions WHERE token=? OR expires<?',(sid,time.time()))
            db.execute('INSERT INTO sessions VALUES(?,?,?)',(token, uid, time.time()+86400))
            self.cookie = self.session_name+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400'
            return {'ok':True}
        if post and path=='/api/logout':
            db.execute('DELETE FROM sessions WHERE token=?',(sid,))
            self.cookie = self.session_name+'=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'
            return {'ok':True}
        check(user, 'Please sign in again to continue.', 401)
        if path=='/api/orders':
            if post:
                check(not admin, 'Use a customer account to order.',403)
                return order(db,user,d,now)
            rows = db.execute('SELECT * FROM orders WHERE user=? OR ? ORDER BY id DESC',(user['id'],bool(admin)))
            return [dict(id=r['id'],created=r['created'],items=json.loads(r['items']),details=json.loads(r['details']),
                         total=r['total'],status=r['status'],plan=r['plan'],note=r['note'] if admin else '') for r in rows]
        check(admin, 'Admin login required.',403)
        if path=='/api/feedback' and not post:
            return [dict(r) for r in db.execute('SELECT * FROM feedback ORDER BY id DESC')]
        if path=='/api/products' and post:
            return save_product(db,d)
        if path=='/api/team' and post:
            return save_member(db,d)
        if path=='/api/plan' and post:
            check(d.get('status') in STAGES and type(d.get('id')) is int, 'Choose a valid order and stage.')
            check(db.execute('UPDATE orders SET status=?,plan=?,note=? WHERE id=?',
                (d['status'],day(d.get('plan','')),field(d,'note','a plan note',700,0),d['id'])).rowcount,'Order not found.',404)
            return {'ok':True}
        if path=='/api/password' and post:
            saved = db.execute('SELECT password FROM users WHERE id=?',(user['id'],)).fetchone()[0]
            check(hmac.compare_digest(saved,password_hash(field(d,'current','your current password',128),saved.split(':')[0])),'Current password is incorrect.')
            password = field(d,'password','a password with at least 12 characters',128,12)
            db.execute('UPDATE users SET password=? WHERE id=?',(password_hash(password),user['id']))
            db.execute('DELETE FROM sessions WHERE user=? AND token<>?',(user['id'],sid))
            (DATA / 'admin-login.txt').unlink(missing_ok=True)
            return {'ok':True}
        raise Problem('Page not found.',404)

if __name__ == '__main__':
    port = int(os.environ.get('PAHADI_PORT','8766'))
    url = f'http://127.0.0.1:{port}/'
    try:
        server = ThreadingHTTPServer(('127.0.0.1', port),Store)
    except OSError:
        if '--open' in sys.argv:
            webbrowser.open(url)
        sys.exit(f'Port {port} is already in use. Check whether the shop is already running.')
    initialize()
    print(f'Pahadi Mushrooms at {url}  |  Keep this window open. Press Ctrl+C to stop.',flush=True)
    if '--open' in sys.argv:
        webbrowser.open(url)
    server.serve_forever()
