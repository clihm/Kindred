import { useEffect, useRef, useState } from 'react';

const zone = 'Africa/Lagos';
const when = (d) => new Date(d).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: zone });
const hour = (d) => new Date(d).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', timeZone: zone });

async function api(path, method = 'GET', body) {
  const res = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Something went wrong. Try again.');
  return data;
}

// Slides content in from the side each time it enters the screen
function Slide({ from = 'left', delay = 0, className = '', children }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.15 });
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, []);
  return (
    <div ref={ref} className={`watch ${className}`}>
      <div className={`slide ${from} ${seen ? 'in' : ''}`} style={{ transitionDelay: `${delay}ms` }}>{children}</div>
    </div>
  );
}

const services = [
  ['General care', 'Check-ups and everyday illness', 'https://images.pexels.com/photos/5998450/pexels-photo-5998450.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&fit=crop'],
  ['Dentistry', 'Cleaning, fillings, toothache', 'https://images.pexels.com/photos/3845810/pexels-photo-3845810.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&fit=crop'],
  ['Child health', 'Growth checks and vaccines', 'https://images.pexels.com/photos/5998446/pexels-photo-5998446.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&fit=crop'],
];

function Home({ go }) {
  return (
    <>
      <section className="hero">
        <Slide from="left">
          <h1>Doctors and dentists for your whole family</h1>
          <p>A family clinic for adults and children. See a doctor or dentist, and book online before you come.</p>
          <button className="main" onClick={() => go('book')}>Book an appointment</button>
        </Slide>
        <Slide from="right" className="fill"><div className="photo tall" style={{ backgroundImage: 'url(https://images.pexels.com/photos/5998441/pexels-photo-5998441.jpeg?auto=compress&cs=tinysrgb&w=1260&h=750&fit=crop)' }} /></Slide>
      </section>
      <section className="grid">
        {services.map(([name, text, file], i) => (
          <Slide key={name} from="right" delay={i * 120}>
            <div className="photo" style={{ backgroundImage: `url(${file})` }} />
            <h3>{name}</h3>
            <p>{text}</p>
          </Slide>
        ))}
      </section>
    </>
  );
}

function SignIn({ done }) {
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    try {
      const data = await api(isNew ? 'auth/register' : 'auth/login', 'POST', Object.fromEntries(new FormData(e.target)));
      localStorage.setItem('token', data.token);
      done();
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <form className="narrow" onSubmit={submit}>
      <h2>{isNew ? 'Create your account' : 'Sign in'}</h2>
      {isNew && <label>Full name<input name="fullName" required /></label>}
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" minLength="8" required /></label>
      {error && <p role="alert">{error}</p>}
      <button className="main">{isNew ? 'Create account' : 'Sign in'}</button>
      <button type="button" className="text" onClick={() => setNew(!isNew)}>{isNew ? 'I already have an account' : 'Create a new account'}</button>
    </form>
  );
}

function Book({ fail }) {
  const [doctors, setDoctors] = useState([]);
  const [list, setList] = useState([]);
  const [pick, setPick] = useState({ serviceId: '', doctorId: '', date: '' });
  const [slots, setSlots] = useState([]);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const ready = pick.serviceId && pick.doctorId && pick.date;
  const load = () => (ready ? api('slots?' + new URLSearchParams(pick)).then(setSlots).catch(fail) : setSlots([]));

  useEffect(() => {
    api('doctors').then(setDoctors).catch(fail);
    api('services').then(setList).catch(fail);
  }, []);
  useEffect(() => { load(); }, [pick]);

  const change = (e) => { setDone(''); setError(''); setPick({ ...pick, [e.target.name]: e.target.value }); };
  async function book(startsAt) {
    try {
      await api('appointments', 'POST', { ...pick, startsAt });
      setError('');
      setDone(when(startsAt));
    } catch (e) {
      setError(e.message);
    }
    load();
  }

  return (
    <div className="narrow">
      <h2>Choose a time</h2>
      <label>Service
        <select name="serviceId" value={pick.serviceId} onChange={change}>
          <option value="">Choose a service</option>
          {list.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.durationMinutes} min)</option>)}
        </select>
      </label>
      <label>Doctor
        <select name="doctorId" value={pick.doctorId} onChange={change}>
          <option value="">Choose a doctor</option>
          {doctors.map((d) => <option key={d.id} value={d.id}>{d.user.fullName}, {d.specialty}</option>)}
        </select>
      </label>
      <label>Date<input type="date" name="date" value={pick.date} onChange={change} /></label>
      {done && (
        <div className="success" role="status" key={done}>
          <svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="23" /><path d="M15 27l7 7 15-16" /></svg>
          <strong>Booked for {done}</strong>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="times">
        {slots.map((s, i) => <button key={s} className="time" style={{ animationDelay: `${i * 40}ms` }} onClick={() => book(s)}>{hour(s)}</button>)}
      </div>
      {ready && !slots.length && <p>No free times that day. Try another weekday.</p>}
    </div>
  );
}

function Visits({ fail }) {
  const [mine, setMine] = useState(null);
  const load = () => api('appointments').then(setMine).catch(fail);
  useEffect(() => { load(); }, []);
  const cancel = (id) => api(`appointments/${id}/cancel`, 'PATCH').then(load).catch(fail);
  return (
    <div className="narrow">
      <h2>Your visits</h2>
      {mine && !mine.length && <p>You have no appointments yet.</p>}
      {mine?.map((a, i) => (
        <Slide key={a.id} from="right" delay={i * 80}>
          <strong>{when(a.startsAt)}</strong>
          <p>{a.service.name} with {a.doctor.user.fullName} ({a.status})</p>
          {a.status === 'booked' && <button className="text" onClick={() => cancel(a.id)}>Cancel appointment</button>}
        </Slide>
      ))}
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState('home');
  const [signedIn, setSignedIn] = useState(!!localStorage.getItem('token'));
  const signOut = () => { localStorage.removeItem('token'); setSignedIn(false); setPage('home'); };
  const fail = (e) => (e.message === 'Please log in again.' ? signOut() : alert(e.message));
  const go = (p) => { setPage(p); window.scrollTo(0, 0); };
  return (
    <>
      <nav>
        <strong>Kindred Family Clinic</strong>
        <button onClick={() => go('home')}>Home</button>
        <button onClick={() => go('book')}>Book</button>
        <button onClick={() => go('visits')}>Visits</button>
        {signedIn && <button onClick={signOut}>Sign out</button>}
      </nav>
      <main>
        {page === 'home' && <Home go={go} />}
        {page !== 'home' && !signedIn && <SignIn done={() => setSignedIn(true)} />}
        {page === 'book' && signedIn && <Book fail={fail} />}
        {page === 'visits' && signedIn && <Visits fail={fail} />}
      </main>
    </>
  );
}
