'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const rules = require('./public/rc6-rules.js');
const { weights } = require('./strategy-rc6/catalog.json');

test('new plans use the catalog weights and start with empty records', () => {
    const plan = rules.fresh('https://example.com', weights, 'test-plan');
    assert.equal(plan.profile.label, 'example.com');
    assert.equal(plan.revision, 0);
    assert.deepEqual(plan.needs, []);
    assert.deepEqual(plan.weights, weights);
    assert.notEqual(plan.weights, weights);
    assert.equal(rules.validWeights(weights), true);
    assert.equal(rules.validWeights([100, 100, 0, 0, 0, 0]), false);
});

test('an opportunity with documented maximum scores receives 100', () => {
    const row = {
        id: 'TEST-1',
        query: 'آزمایش',
        evidence: 'Sample evidence',
        date: '2026-01-15',
        supply: 'بله',
        s0: 5, s1: 5, s2: 5, s3: 5, s4: 5, s5: 5
    };
    assert.deepEqual(rules.opportunity(row, weights), {
        score: 100,
        status: 'واجد بررسی',
        eligible: true
    });
    assert.equal(rules.opportunity({ ...row, s5: 6 }, weights).eligible, false);
});
