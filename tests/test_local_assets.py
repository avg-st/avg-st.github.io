"""The deployed site must be able to load its resources from one origin."""
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import unittest
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]


class Resources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in ('script', 'img', 'iframe', 'source') and attrs.get('src'):
            self.urls.append(attrs['src'])
        if tag == 'link' and attrs.get('rel') in ('stylesheet', 'preload', 'icon', 'preconnect', 'dns-prefetch'):
            self.urls.append(attrs['href'])


class LocalAssets(unittest.TestCase):
    def assert_local(self, file, url):
        if url.startswith(('data:', 'blob:', '#')):
            return
        parsed = urlsplit(url)
        self.assertFalse(parsed.scheme or parsed.netloc, f'{file}: {url}')
        target = (ROOT if parsed.path.startswith('/') else file.parent) / unquote(parsed.path.lstrip('/'))
        self.assertTrue(target.is_file(), f'{file}: missing {target}')
        return target

    def test_html_and_css_resources_are_local_and_exist(self):
        for file in [ROOT / 'index.html', ROOT / 'elements/ribbon/index.html']:
            parser = Resources()
            parser.feed(file.read_text(encoding='utf-8'))
            for url in parser.urls:
                self.assert_local(file, url)
        for file in ROOT.rglob('*.css'):
            text = re.sub(r'/\*.*?\*/', '', file.read_text(encoding='utf-8'), flags=re.S)
            for url in re.findall(r'url\(\s*[\'"]?([^\)\'"\s]+)', text):
                self.assert_local(file, url)

    def test_three_module_graph_is_complete_and_local(self):
        html = (ROOT / 'index.html').read_text(encoding='utf-8')
        mappings = json.loads(re.search(r'<script type="importmap">(.*?)</script>', html, re.S)[1])['imports']
        queue = [ROOT / 'elements' / name for name in ('hero-planet.js', 'space-flight.js', 'pedestal.js')]
        seen = set()
        while queue:
            file = queue.pop().resolve()
            if file in seen:
                continue
            seen.add(file)
            text = file.read_text(encoding='utf-8')
            for specifier in re.findall(r'''^\s*import\s+(?:[^;]*?\s+from\s*)?['"]([^'"]+)['"]''', text, re.M):
                if specifier in mappings:
                    target = self.assert_local(ROOT / 'index.html', mappings[specifier])
                elif specifier.startswith('three/addons/'):
                    target = self.assert_local(ROOT / 'index.html', mappings['three/addons/'] + specifier[len('three/addons/'):])
                else:
                    target = self.assert_local(file, specifier)
                queue.append(target)
        self.assertEqual(len(seen), 7)

    def test_models_reference_local_buffers_and_textures(self):
        for file in (ROOT / 'assets/models').rglob('*.gltf'):
            model = json.loads(file.read_text(encoding='utf-8'))
            for resource in model.get('buffers', []) + model.get('images', []):
                if 'uri' in resource:
                    self.assert_local(file, resource['uri'])

    def test_vendor_files_match_recorded_checksums(self):
        for item in json.loads((ROOT / 'assets/vendor/manifest.json').read_text(encoding='utf-8')):
            self.assertEqual(hashlib.sha256((ROOT / item['path']).read_bytes()).hexdigest(), item['sha256'], item['path'])


if __name__ == '__main__':
    unittest.main()
