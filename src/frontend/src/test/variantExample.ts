import { boundary } from './boundariesServer';
import { estimated } from './projectServers';
import { risk } from './risksServer';
import { module, variant } from './variantsServer';

/** The project of FR-033 of feature 018 with its two variants, and a boundary */
export function variantExample() {
  const signIn = module('Sign-in', { color: 'violet' });
  const picture = module('Profile picture', { color: 'indigo', description: 'Uploading and storing a photo.' });
  const single = module('Single sign-on', { color: 'blue' });

  const accounts = estimated('User accounts', null, null);
  const login = estimated('Login page', accounts, [10, 16, 28], signIn);
  const branch = estimated('Profile picture', accounts, [20, 30, 40], picture);
  const upload = estimated('Upload and crop', branch, [10, 14, 24]);
  const workItems = [
    accounts,
    estimated('Database tables', accounts, [8, 12, 16]),
    login,
    estimated('Logout', accounts, [2, 3, 4], signIn),
    branch,
    upload,
    estimated('Image storage', branch, [6, 8, 16]),
    estimated('Single sign-on', accounts, [12, 20, 40], single),
  ];

  return {
    modules: [signIn, picture, single],
    variants: [variant('Basic user', [signIn]), variant('Full user management', [signIn, picture])],
    workItems,
    risks: [
      risk('Login is attacked', { rating: { likelihood: 'possible', impact: 'major' } }),
      risk('Abuse of photos', { rating: { likelihood: 'unlikely', impact: 'moderate' }, impactMh: 20, moduleId: picture.id }),
      risk('Logins are forgotten', { rating: { likelihood: 'possible', impact: 'minor' }, impactMh: 10, workItemId: login.id }),
    ],
    boundaries: [boundary('exclusion', 'No video', { moduleId: picture.id })],
  };
}
