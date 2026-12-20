"""Local integration checks. No customer or production shop data is used."""
import base64
import http.client
import json
from datetime import datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from unittest.mock import patch

import server


class ShopTest(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.data = Path(folder.name)
        self.enterContext(patch.object(server, 'DATA', self.data))
        server.initialize()
        self.server = server.ThreadingHTTPServer(('127.0.0.1', 0), server.Store)
        Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        self.sessions = {}
        self.admin = {'email': server.ADMIN,
                      'password': (self.data/'admin-login.txt').read_text().split('Password: ')[1].splitlines()[0]}
        self.customer = dict(name='Test Customer',email='test@example.test',password='local-testing')
        self.order = dict(name='Test Customer',phone='9000000000',pin='173212',address='123 Test Lane',city='Solan',
                          state='Himachal Pradesh',items=[dict(id=1,size='500 g',qty=2,price=235)],request='test')

    def call(self, route, data=None, who='guest', status=200):
        c = http.client.HTTPConnection('127.0.0.1', self.server.server_port,timeout=5)
        try:
            c.request('POST' if data is not None else 'GET', '/api/'+route,
                      json.dumps(data) if data is not None else None,
                      {'Cookie':self.sessions.get(who,''),'Content-Type':'application/json'})
            res = c.getresponse()
            if res.getheader('Set-Cookie'):
                self.sessions[who]=res.getheader('Set-Cookie').split(';')[0]
            body = json.loads(res.read())
            self.assertEqual(status,res.status,body)
            return body
        finally:
            c.close()

    def test_catalogue_and_inventory(self):
        products = self.call('shop')['products']
        self.assertEqual(len(products),23)
        self.assertEqual([len(p['packs']) for p in products[:8]], [3]*8)
        self.assertTrue(all(p['image'] for p in products))
        powders = {p['name']:p['image'] for p in products if p['category']=='Powders'}
        varieties = ('Oyster','White Button','Shiitake','Milky','King Oyster','Wood Ear','Lion’s Mane','Enoki')
        self.assertEqual(powders, {name+' Mushroom Powder':f'/images/Powder{i}.jpg'
                                   for i,name in enumerate(varieties,1)})
        for p in products:
            if p['image']:
                self.assertTrue((server.WEB/p['image'][1:]).is_file())
        self.call('admin-login',self.admin,'admin')
        self.call('register',self.customer,'customer')
        for stock in ['out','scheduled','available']:
            when = (datetime.now(server.IST)+timedelta(days=2)).date().isoformat()
            saved=self.call('products',dict(products[0],stock=stock,availableOn=when),'admin')
            self.assertEqual(saved['stock'],stock)
            self.call('orders', self.order, 'customer', status=200 if stock=='available' else 409)
        self.call('products',dict(products[0],packs={'500 g':10}),'admin',400)
        self.call('products',dict(products[0],stock='scheduled',availableOn='2022-05-05'),'admin',400)
        new=dict(products[-1],name='Sample product')
        del new['id']
        new['image']='data:image/jpeg;base64,'+base64.b64encode((server.WEB/'images/Raw1.jpg').read_bytes()).decode()
        saved=self.call('products',new,'admin')
        self.assertTrue((self.data/saved['image'][1:]).is_file())
        server.initialize()
        self.assertEqual(self.call('shop')['products'][-1], saved)

    def test_team(self):
        initial = self.call('shop')['team']
        self.assertEqual([p['image'] for p in initial],
                         [f'/images/Team{i}.jpg' for i in (1,2,4,6,8,3,5,7,9)])
        profile = dict(name='Example grower', role='Milky mushroom grower', section='Growers')
        self.call('team',profile,status=401)
        self.call('register',self.customer,'customer')
        self.call('team',profile,'customer',403)
        self.call('admin-login',self.admin,'admin')
        for invalid in (dict(name=' '),dict(role=''),dict(section='Other'),dict(image='bad file')):
            self.call('team',dict(profile,**invalid),'admin',400)
        self.call('team',dict(profile,id=300),'admin',404)
        image = (server.WEB/'images/Team7.jpg').read_bytes()
        profile['image']='data:image/jpeg;base64,'+base64.b64encode(image).decode()
        member=self.call('team',profile,'admin')[5]
        self.assertEqual(member['name'],profile['name'])
        self.assertEqual((self.data/member['image'][1:]).read_bytes(),image)
        new_team=dict(name='Example team',role='Seasoning',section='Product teams',visible=False)
        hidden=self.call('team',new_team,'admin')[-1]
        self.assertFalse(hidden['visible'])
        self.assertNotIn(hidden,self.call('shop',who='customer')['team'])
        self.call('team',dict(hidden,visible=True),'admin')
        self.call('team',dict(member,role='Oyster grower'),'admin')
        server.initialize()
        public=self.call('shop')['team']
        self.assertEqual(public[5]['role'],'Oyster grower')
        self.assertEqual(public[5]['image'],member['image'])
        self.assertEqual(public[-1]['name'],'Example team')
        self.assertEqual(len(public),11)

    def test_permissions_billing_and_planning(self):
        self.call('orders',status=401)
        self.call('register',self.customer,'customer')
        self.call('register',self.customer,status=409)
        self.call('products',{},'customer',403)
        self.call('plan',{},'customer',403)
        self.call('admin-login',self.customer,status=401)
        self.call('login',self.admin,status=401)
        self.call('admin-login',self.admin,'admin')
        self.call('orders',self.order,'admin',403)
        self.call('orders',dict(self.order,phone='1234'),'customer',400)
        self.call('orders',dict(self.order,pin='ABCDEF'),'customer',400)
        self.call('orders',dict(self.order,items=[dict(self.order['items'][0],price=1)]),'customer',409)
        result=self.call('orders',self.order,'customer')
        self.assertEqual(result,self.call('orders',self.order,'customer'))
        self.assertEqual(len(self.call('orders',who='admin')),1)
        self.call('plan',dict(result,status='Preparing',plan='2030-01-02',note='Private note'),'admin')
        self.assertEqual(self.call('orders',who='admin')[0]['note'],'Private note')
        self.call('logout',{},'customer')
        self.call('orders',who='customer',status=401)
        self.call('login',self.customer,'customer')
        order=self.call('orders',who='customer')[0]
        self.assertEqual((order['total'],order['note'],order['status'],order['plan']),(470,'','Preparing','2030-01-02'))
        self.call('register',dict(self.customer,email='another@example.test'),'another')
        self.assertEqual(self.call('orders',who='another'),[])
        self.call('feedback',dict(name='Sample',email='test@example.test',message='Tasty!'))
        self.call('feedback',who='customer',status=403)
        self.assertEqual(self.call('feedback',who='admin')[0]['message'],'Tasty!')
        self.call('password',dict(current=self.admin['password'],password='changed-for-test'),'admin')
        self.assertFalse((self.data/'admin-login.txt').exists())
        self.call('admin-login',dict(self.admin,password='changed-for-test'),'admin')


if __name__=='__main__':
    unittest.main()
