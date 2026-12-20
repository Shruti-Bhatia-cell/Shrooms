"""Run a disposable, local-only shop with the README's sample accounts."""
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
import server


class DemoStore(server.Store):
    session_name = 'pahadi_demo'


def main():
    with TemporaryDirectory(prefix='shrooms-demo-') as folder:
        server.DATA = Path(folder)
        server.initialize()
        with closing(server.database()) as db, db:
            db.execute("UPDATE users SET email=?,password=? WHERE role='admin'",
                       ('admin@example.test', server.password_hash('FarmDemo-2026')))
            db.execute("INSERT INTO users(name,email,password,role) VALUES(?,?,?,'customer')",
                       ('Demo Shopper', 'shopper@example.test', server.password_hash('ShopDemo-2026')))
        (server.DATA / 'admin-login.txt').unlink()
        with server.ThreadingHTTPServer(('127.0.0.1', 8767), DemoStore) as site:
            print('Demo shop at http://127.0.0.1:8767/  |  Use sample data only. Ctrl+C to stop.', flush=True)
            try:
                site.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == '__main__':
    main()
