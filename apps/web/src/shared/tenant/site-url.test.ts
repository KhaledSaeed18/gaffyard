import { tenants } from '@gaffyard/mock-api/tenants';
import { expect, it } from 'vitest';
import { tenantSiteUrl } from './site-url';

const urls = (siteUrl: string) => tenants.map((tenant) => tenantSiteUrl(tenant, siteUrl).href);

it('is the first host of each tenant, with the protocol of the deployment', () => {
  expect(urls('https://gaffyard-abc.vercel.app')).toEqual([
    'https://northlight.gaffyard.example/',
    'https://sahra.gaffyard.example/',
  ]);
});

it('keeps the port and drops a path', () => {
  expect(urls('http://localhost:3300/x?y=1')).toEqual([
    'http://northlight.gaffyard.example:3300/',
    'http://sahra.gaffyard.example:3300/',
  ]);
});
