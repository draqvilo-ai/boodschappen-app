import os, tempfile, unittest
from unittest.mock import patch
import app

class TestApp(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        app.DATABASE_URL=''
        os.environ['SQLITE_PATH']=os.path.join(tmp.name,'test.db')
        self.c=app.app.test_client()

    def test_assets(self):
        for path in ['/','/app.js','/styles.css','/manifest.json','/sw.js']:
            with self.c.get(path) as r:
                self.assertEqual(r.status_code,200)

    def test_private_lists(self):
        def create():
            return {'X-List-Token':self.c.post('/api/lists',json={}).json['token']}
        a,b=create(),create()
        self.c.post('/api/items',headers=a,json=dict(name='melk',quantity='2'))
        def items(h):
            return self.c.get('/api/lists/current',headers=h).json['list']['items']
        path='/api/items/'+items(a)[0]['id']
        self.assertEqual(items(b),[])
        self.c.delete(path,headers=b)
        self.c.patch(path,headers=a,json=dict(checked=True))
        self.assertTrue(items(a)[0]['checked'])
        self.c.delete(path,headers=a)
        self.assertEqual(items(a),[])

    @patch('urllib.request.urlopen',side_effect=TimeoutError)
    def test_no_prices_on_timeout(self,fetch):
        self.assertEqual(self.c.get('/api/prices?q=halfvolle+melk').status_code,503)
        fetch.assert_called_once_with('https://boodschappenvergelijk.nl/vergelijk/halfvolle-melk/',timeout=6)

    def test_import_keeps_checked_and_quantity(self):
        h={'X-List-Token':self.c.post('/api/lists',json={}).json['token']}
        r=self.c.post('/api/items',headers=h,json=dict(name='brood',quantity='2',checked=True))
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json['checked'],1)
        item=self.c.get('/api/lists/current',headers=h).json['list']['items'][0]
        self.assertEqual(item['checked'],1)
        self.assertEqual(item['quantity'],'2')
        self.assertEqual(self.c.patch('/api/items/'+item['id'],headers=h,json=dict(quantity='3')).status_code,200)
        self.assertEqual(self.c.get('/api/lists/current',headers=h).json['list']['items'][0]['quantity'],'3')
