"""Source-level SEO and accessibility contracts; no browser or network required."""
import json
from pathlib import Path
from html.parser import HTMLParser
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tags = []
        self.controls = []
        self.active = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag in ('a', 'button'):
            self.active = {'tag': tag, 'attrs': attrs, 'text': ''}
            self.controls.append(self.active)

    def handle_endtag(self, tag):
        if tag in ('a', 'button'):
            self.active = None

    def handle_data(self, text):
        if self.active:
            self.active['text'] += text

class SiteContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / 'index.html').read_text(encoding='utf8')
        cls.page = Page()
        cls.page.feed(cls.html)

    def test_landmarks_and_unique_ids(self):
        for tag in ('h1', 'main'):
            self.assertEqual(sum(t == tag for t, _ in self.page.tags), 1, tag)
        ids = [a['id'] for _, a in self.page.tags if 'id' in a]
        self.assertEqual(len(ids), len(set(ids)))
        for tag, attrs in self.page.tags:
            if tag == 'a' and attrs.get('href', '').startswith('#'):
                self.assertIn(attrs['href'][1:], ids)

    def test_every_control_has_a_name_and_images_have_alt(self):
        for control in self.page.controls:
            self.assertTrue(control['attrs'].get('aria-label') or control['text'].strip(), control)
        for tag, attrs in self.page.tags:
            if tag == 'img':
                self.assertIn('alt', attrs)
        toggle = next(a for _, a in self.page.tags if a.get('id') == 'nav-toggle')
        self.assertEqual(toggle['aria-controls'], 'nav-menu')
        self.assertEqual(toggle['aria-expanded'], 'false')

    def test_search_and_social_metadata(self):
        meta = {a.get('name') or a.get('property'): a.get('content') for t, a in self.page.tags if t == 'meta'}
        self.assertGreater(len(meta['description']), 80)
        self.assertLessEqual(len(meta['description']), 155)
        self.assertEqual(meta['og:url'], 'https://avg-st.github.io/')
        self.assertEqual(meta['twitter:card'], 'summary_large_image')
        self.assertIn('index', meta['robots'])
        canonical = [a['href'] for t, a in self.page.tags if t == 'link' and a.get('rel') == 'canonical']
        self.assertEqual(canonical, ['https://avg-st.github.io/'])
        block = self.html.split('<script type="application/ld+json">', 1)[1].split('</script>', 1)[0]
        graph = json.loads(block)['@graph']
        self.assertEqual({node['@type'] for node in graph}, {'Person', 'WebSite', 'WebPage', 'Service'})
        sitemap = ET.parse(ROOT / 'sitemap.xml')
        self.assertEqual(sitemap.find('.//{*}loc').text, canonical[0])
        self.assertIn('Sitemap: https://avg-st.github.io/sitemap.xml', (ROOT / 'robots.txt').read_text())

    def test_local_assets_exist_and_reading_mode_is_crawlable(self):
        for tag, attrs in self.page.tags:
            attribute = 'src' if tag in ('img', 'script', 'iframe') else 'href' if tag == 'link' else None
            value = attrs.get(attribute, '')
            if value and not value.startswith(('http', '#', 'data:')):
                self.assertTrue((ROOT / value.split('?')[0]).is_file(), value)
        self.assertIn('href="?view=reading#home"', self.html)
        self.assertIn('<noscript>', self.html)
        self.assertIn('id="solutions"', self.html)
        self.assertIn('Mobile app development.', self.html)

if __name__ == '__main__':
    unittest.main()
