// Public configuration of WeightGuesser Web. Access is enforced by firestore.rules.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js'
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js'

const app=initializeApp({
  apiKey:'AIzaSyD6SSEvTlmoaA3QvLt0esC2r_MLGjYMMco',
  authDomain:'weightguesser-35641.firebaseapp.com',
  projectId:'weightguesser-35641',
  appId:'1:483299629251:web:9f6f4c1145095988be2a76'
})
const auth=getAuth(app)
auth.languageCode='ru'
const google=new GoogleAuthProvider()
google.setCustomParameters({prompt:'select_account'})

export const observe=callback=>onAuthStateChanged(auth,user=>callback(user?.uid||null))
export const login=()=>signInWithPopup(auth,google)
export const logout=()=>signOut(auth)

async function profile(uid){
  const store=await import('https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore-lite.js')
  if(!uid||auth.currentUser?.uid!==uid)throw new Error('Account changed')
  return {store,ref:store.doc(store.getFirestore(app),'profiles',uid)}
}
export async function read(uid){
  const {store,ref}=await profile(uid)
  const snapshot=await store.getDoc(ref)
  return snapshot.exists()?snapshot.data():null
}
export async function save(uid,data){
  const {store,ref}=await profile(uid)
  await store.setDoc(ref,data)
}
