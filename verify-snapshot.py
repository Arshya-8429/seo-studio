"""Offline test of the read-only Google bridge, using no real account."""
import gsc

class Dummy:
    def searchanalytics(self):
        return self

    def query(self, siteUrl, body):
        assert siteUrl == 'sc-domain:example.com'
        assert body['type'] == 'web' and body['dataState'] == 'final'
        assert body['startDate'] == '2026-11-23'
        self.dims = body['dimensions']
        self.calls.append(body)
        return self

    def execute(self):
        keys = {'query': 'عبارت نمونه', 'page': 'https://example.com/', 'date': '2026-12-20'}
        return {'rows':[{'keys':[keys[d] for d in self.dims],'position':4,'impressions':20,'clicks':2,'ctr':0.1}]}

if __name__ == '__main__':
    fake=Dummy()
    fake.calls=[]
    gsc.kind={'type':'service_account'}
    gsc.credential=gsc.base/'gsc.py'
    gsc.gsc.get_gsc_service=lambda: fake
    result=gsc.snapshot({'property':'sc-domain:example.com','to':'2026-12-20','keyword':'عبارت نمونه'})
    assert len(fake.calls)==5 and result['queryPages'][0]['query']=='عبارت نمونه'
    assert result['days'][0]['date']=='2026-12-20'
    assert fake.calls[-1]['dimensionFilterGroups'][0]['filters'][0]['operator']=='equals'
    assert result['total']['ctr']==10 and result['queries'][0]['impressions']==20
    print('PASS read-only 28-day bridge, dates, totals, dimensions and exact query filter (offline)')
