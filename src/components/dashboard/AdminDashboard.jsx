import Header from '../../assets/Others/Header'
import AllTask from '../../assets/Others/AllTask'

export default function AdminDashboard({ user, tasks = [], onLogout }) {
  return <main className="min-h-screen bg-[#1c1c1c] p-6 text-white md:p-10">
    <Header Data={user} onLogout={onLogout} />
    <section className="mt-8 rounded bg-[#292929] p-5">
      <h2 className="text-xl font-semibold">Tasks</h2>
      <p className="mt-2 text-sm text-gray-300">Task data is shown when included in the login response.</p>
    </section>
    <AllTask tasks={tasks} />
  </main>
}
