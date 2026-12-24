require('dotenv').config();
const { ensureDemoJobs, db } = require('../src/store');

const added = ensureDemoJobs();
const total = db.jobs.filter(job => job.isDemo).length;
console.log(added + ' new demo sample jobs added.');
console.log(total + ' demo sample jobs are now available.');
console.log('These listings use simulated USD only; no real payments are enabled.');
