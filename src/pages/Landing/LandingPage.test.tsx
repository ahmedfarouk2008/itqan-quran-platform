import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LandingPage from './LandingPage';
import type { LandingContent } from './landingContent';

const empty: LandingContent = { whatsapp: null, prices: { plan_4: null, plan_8: null }, audiences: [], teacherSelection: [] };
const view = (content: LandingContent) =>
    render(<MemoryRouter><LandingPage content={content} /></MemoryRouter>).container;

describe('LandingPage', () => {
    it('sends new visitors to signup and existing users to login', () => {
        const page = view(empty);
        expect(page.querySelector('.hero-actions .btn-primary')?.getAttribute('href')).toBe('/signup');
        expect(page.querySelector('.header-actions a[href="/login"]')).not.toBeNull();
    });

    it('hides everything we have no real information for', () => {
        const page = view(empty);
        expect(page.querySelector('#audiences, #teachers, .plan-price, a[href*="wa.me"]')).toBeNull();
    });

    it('shows price, WhatsApp and optional sections once filled in', () => {
        const page = view({
            whatsapp: '+20 100 000 0000',
            prices: { plan_4: 300, plan_8: null },
            audiences: [{ title: 'للأطفال', description: 'وصف' }],
            teacherSelection: [{ title: 'اختبار', description: 'وصف' }],
        });
        expect(page.querySelector('a[href^="https://wa.me/201000000000?"]')).not.toBeNull();
        expect(page.querySelectorAll('.plan-price')).toHaveLength(1);
        expect(page.querySelectorAll('.plan-ask')).toHaveLength(1);
        expect(page.querySelector('#audiences')).not.toBeNull();
        expect(page.querySelector('#teachers')).not.toBeNull();
    });

    it('marks as many session days as the plan really includes', () => {
        const counts = [...view(empty).querySelectorAll('.month')].map((m) => m.querySelectorAll('.is-session').length);
        expect(counts).toEqual([4, 8]);
    });
});
