// Everything the game uses from Firebase, bundled into js/vendor/firebase.js. To rebuild, in an empty folder:
//   npm i firebase@13.4.0 esbuild && cp <repo>/tools/firebase-entry.js . && npx esbuild firebase-entry.js --bundle --minify --format=esm --outfile=<repo>/js/vendor/firebase.js
export { initializeApp } from 'firebase/app';
export { getAuth, initializeAuth, inMemoryPersistence, signInAnonymously, signInWithEmailAndPassword, signOut, connectAuthEmulator } from 'firebase/auth';
export {
  getDatabase, connectDatabaseEmulator, ref, get, set, update, remove, onValue, runTransaction, onDisconnect, query, orderByChild,
  limitToLast, serverTimestamp, goOffline, goOnline,
} from 'firebase/database';
