"""The scheduled workflows' wiring: things only a live run would otherwise show."""
import unittest
from pathlib import Path

WORKFLOWS = Path(__file__).resolve().parents[2] / '.github' / 'workflows'


class DailyRebuildBuildsBothSites(unittest.TestCase):
    """A dated article goes live at the first build on or after its date, on sensei-hq.com and sensei-hq.org alike."""

    def test_calls_the_deploy_hook_of_each_site(self):
        wf = (WORKFLOWS / 'daily-publish.yml').read_text()
        self.assertIn('secrets.CLOUDFLARE_DEPLOY_HOOK }}', wf)
        self.assertIn('secrets.CLOUDFLARE_DEPLOY_HOOK_ORG }}', wf)
