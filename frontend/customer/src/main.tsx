
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import CustomerApp from './app/CustomerApp';
import RunnerPublicProfile from './RunnerPublicProfile';
import RunnerPublicReviews from './RunnerPublicReviews';

import '../styles/customer.css';
import '../styles/app-shell.css';
import '../styles/app-shell-integration.css';
import '../styles/customer-drawer.css';

import './features/notifications/CustomerNotifications.css';

export { default as CustomerApp } from './app/CustomerApp';

const rootElement = document.getElementById('customer-app');

const publicRunnerReviewsMatch = window.location.pathname.match(
    /^\/me\/([A-Za-z0-9_-]{3,50})\/ulasan\/?$/,
);

const publicRunnerMatch = window.location.pathname.match(
    /^\/me\/([A-Za-z0-9_-]{3,50})\/?$/,
);

if (rootElement) {
    createRoot(rootElement).render(
        <StrictMode>
            {publicRunnerReviewsMatch ? (
                <RunnerPublicReviews slug={publicRunnerReviewsMatch[1]} />
            ) : publicRunnerMatch ? (
                <RunnerPublicProfile slug={publicRunnerMatch[1]} />
            ) : (
                <CustomerApp />
            )}
        </StrictMode>,
    );
}

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker
            .register('/sw.js')
            .catch((error) => {
                console.error(
                    'Customer Service Worker registration failed:',
                    error,
                );
            });
    });
}
