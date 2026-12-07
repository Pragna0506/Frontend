import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { authApi, appointmentApi, type Appointment, type User } from './api'
import './App.css'

const toLocalDate = (date = new Date()) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('appointment_token'))
  const [user, setUser] = useState<User | null>(null)
  const [view, setView] = useState<'login' | 'signup'>('login')
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [availableSlots, setAvailableSlots] = useState<string[]>([])
  const [selectedDate, setSelectedDate] = useState(toLocalDate())
  const [selectedTime, setSelectedTime] = useState('')
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [editing, setEditing] = useState<Appointment | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const flash = (message: string, isError = false) => {
    if (isError) setError(message)
    else setSuccess(message)
  }

  const clearMessages = () => {
    setError('')
    setSuccess('')
  }

  const loadAppointments = async (status = statusFilter) => {
    const response = await appointmentApi.list(status || undefined)
    setAppointments(response.data)
  }

  const loadSlots = async (date: string) => {
    const response = await appointmentApi.availableSlots(date)
    setAvailableSlots(response.data.availableSlots)
  }

  useEffect(() => {
    if (!token) return
    clearMessages()
    Promise.all([authApi.profile(), loadAppointments(), loadSlots(selectedDate)])
      .then(([profile]) => setUser(profile.data))
      .catch((err: Error) => {
        if (err.message.includes('expired') || err.message.includes('Token')) logout()
        else flash(err.message, true)
      })
  }, [token])

  useEffect(() => {
    if (!token) return
    loadSlots(selectedDate).catch((err: Error) => flash(err.message, true))
  }, [selectedDate])

  const logout = () => {
    localStorage.removeItem('appointment_token')
    setToken(null)
    setUser(null)
    setAppointments([])
  }

  const handleAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    clearMessages()
    setLoading(true)
    const form = new FormData(event.currentTarget)
    try {
      if (view === 'signup') {
        await authApi.signup({
          name: String(form.get('name')),
          email: String(form.get('email')),
          password: String(form.get('password')),
          phone: String(form.get('phone') || '') || undefined,
        })
        setView('login')
        flash('Account created. Please sign in.')
      } else {
        const response = await authApi.login({
          email: String(form.get('email')),
          password: String(form.get('password')),
        })
        localStorage.setItem('appointment_token', response.token)
        setToken(response.token)
        setUser(response.data)
      }
    } catch (err) {
      flash((err as Error).message, true)
    } finally {
      setLoading(false)
    }
  }

  const createOrUpdate = async (event: FormEvent) => {
    event.preventDefault()
    clearMessages()
    setLoading(true)
    try {
      if (editing) {
        await appointmentApi.update(editing.id, { title, notes, date: selectedDate, time: selectedTime })
        setEditing(null)
        flash('Appointment updated')
      } else {
        await appointmentApi.create({ title, notes, date: selectedDate, time: selectedTime })
        flash('Appointment booked successfully')
      }
      setTitle('')
      setNotes('')
      setSelectedTime('')
      await Promise.all([loadAppointments(), loadSlots(selectedDate)])
    } catch (err) {
      flash((err as Error).message, true)
    } finally {
      setLoading(false)
    }
  }

  const beginEdit = (appointment: Appointment) => {
    setEditing(appointment)
    setTitle(appointment.title)
    setNotes(appointment.notes || '')
    setSelectedDate(appointment.date)
    setSelectedTime(appointment.time)
    clearMessages()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelAppointment = async (appointment: Appointment) => {
    if (!window.confirm(`Cancel “${appointment.title}”?`)) return
    clearMessages()
    try {
      await appointmentApi.cancel(appointment.id)
      await Promise.all([loadAppointments(), loadSlots(selectedDate)])
      flash('Appointment cancelled')
    } catch (err) {
      flash((err as Error).message, true)
    }
  }

  const filterAppointments = async (status: string) => {
    setStatusFilter(status)
    try { await loadAppointments(status) } catch (err) { flash((err as Error).message, true) }
  }

  const upcomingCount = useMemo(() => appointments.filter((item) => item.status === 'Pending' || item.status === 'Confirmed').length, [appointments])

  if (!token) {
    return (
      <main className="auth-page">
        <section className="auth-hero">
          <div className="brand-mark">A</div>
          <p className="eyebrow">APPOINTMENT CARE</p>
          <h1>Schedule with confidence.</h1>
          <p>Simple, secure booking for your next visit.</p>
        </section>
        <section className="auth-card">
          <div className="auth-tabs">
            <button className={view === 'login' ? 'active' : ''} onClick={() => setView('login')}>Sign in</button>
            <button className={view === 'signup' ? 'active' : ''} onClick={() => setView('signup')}>Create account</button>
          </div>
          <form onSubmit={handleAuth} className="form-stack">
            {view === 'signup' && (
              <label>Full name<input name="name" minLength={2} required placeholder="Alex Morgan" /></label>
            )}
            <label>Email address<input name="email" type="email" required placeholder="alex@example.com" /></label>
            {view === 'signup' && <label>Phone <span>(optional)</span><input name="phone" minLength={7} maxLength={15} placeholder="+91 98765 43210" /></label>}
            <label>Password<input name="password" type="password" minLength={view === 'signup' ? 8 : 1} required placeholder="••••••••" /></label>
            {error && <div className="alert error">{error}</div>}
            {success && <div className="alert success">{success}</div>}
            <button className="primary" disabled={loading}>{loading ? 'Please wait...' : view === 'login' ? 'Sign in' : 'Create account'}</button>
          </form>
        </section>
      </main>
    )
  }

  return (
    <main className="dashboard">
      <header className="topbar">
        <div className="brand"><div className="brand-mark small">A</div><span>Ardent</span></div>
        <div className="profile">
          <div className="avatar">{user?.name?.charAt(0).toUpperCase()}</div>
          <div><strong>{user?.name}</strong><small>{user?.email}</small></div>
          <button className="text-button" onClick={logout}>Sign out</button>
        </div>
      </header>

      <div className="dashboard-grid">
        <section className="booking-panel">
          <p className="eyebrow">NEW APPOINTMENT</p>
          <h1>{editing ? 'Update appointment' : 'Book your visit'}</h1>
          {editing && <button className="link-button" onClick={() => { setEditing(null); setTitle(''); setNotes(''); setSelectedTime('') }}>Cancel editing</button>}

          <form onSubmit={createOrUpdate} className="form-stack">
            <label>Appointment title<input value={title} onChange={(event) => setTitle(event.target.value)} minLength={2} maxLength={100} required placeholder="Dental checkup" /></label>
            <label>Notes <span>(optional)</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} placeholder="Any details you'd like us to know" /></label>
            <label>Preferred date<input type="date" value={selectedDate} min={toLocalDate()} onChange={(event) => { setSelectedDate(event.target.value); setSelectedTime('') }} required /></label>

            <div>
              <span className="label">Available time</span>
              <div className="slots">
                {availableSlots.length ? availableSlots.map((slot) => (
                  <button type="button" key={slot} className={selectedTime === slot ? 'slot selected' : 'slot'} onClick={() => setSelectedTime(slot)}>{slot}</button>
                )) : <p className="empty-inline">No available slots for this date.</p>}
              </div>
            </div>

            {error && <div className="alert error">{error}</div>}
            {success && <div className="alert success">{success}</div>}
            <button className="primary" disabled={loading || !selectedTime}>{loading ? 'Please wait...' : editing ? 'Save changes' : 'Confirm booking'}</button>
          </form>
        </section>

        <section className="appointments-panel">
          <div className="section-heading">
            <div><p className="eyebrow">YOUR SCHEDULE</p><h2>Appointments</h2></div>
            <span className="count">{upcomingCount} upcoming</span>
          </div>
          <div className="filters">
            {['', 'Pending', 'Confirmed', 'Cancelled', 'Completed'].map((status) => (
              <button key={status} className={statusFilter === status ? 'active' : ''} onClick={() => filterAppointments(status)}>{status || 'All'}</button>
            ))}
          </div>

          <div className="appointment-list">
            {appointments.length ? appointments.map((appointment) => (
              <article className="appointment-card" key={appointment.id}>
                <div className="date-block"><strong>{appointment.date.slice(8)}</strong><span>{new Date(`${appointment.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short' })}</span></div>
                <div className="appointment-info"><div><h3>{appointment.title}</h3><span className={`status ${appointment.status.toLowerCase()}`}>{appointment.status}</span></div><p>{appointment.time}{appointment.notes ? ` · ${appointment.notes}` : ''}</p></div>
                {(appointment.status === 'Pending' || appointment.status === 'Confirmed') && (
                  <div className="card-actions"><button onClick={() => beginEdit(appointment)}>Edit</button><button className="danger" onClick={() => cancelAppointment(appointment)}>Cancel</button></div>
                )}
              </article>
            )) : <div className="empty-state"><strong>No appointments found</strong><p>Choose an available time to make your first booking.</p></div>}
          </div>
        </section>
      </div>
    </main>
  )
}

export default App
