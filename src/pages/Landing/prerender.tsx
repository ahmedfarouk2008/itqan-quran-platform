import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import LandingPage from './LandingPage';

// Build-time only (see build-plugins/prerenderLanding.ts): never import this from the app.
export const render = () => renderToString(
    <StaticRouter location="/">
        <LandingPage />
    </StaticRouter>
);
