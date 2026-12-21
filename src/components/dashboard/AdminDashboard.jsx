import React, { useState } from 'react'
import Header from '../../assets/Others/Header'
import CreateTask from '../../assets/Others/CreateTask'
import AllTask from '../../assets/Others/AllTask'
import { getApiErrorMessage, tasksApi } from '../../utils/api'

const AdminDashboard = ({ user, tasks, token, onTasksChange, onLogout }) => {
  const [error, setError] = useState('')
  const createTask = async (task) => {
    try {
      setError('')
      const payload = await tasksApi.create(token, task)
      const created = payload?.task || payload?.data?.task || payload?.data || payload
      onTasksChange((current) => [created, ...current])
    } catch (err) { setError(getApiErrorMessage(err)); throw err }
  }
  return <main className="min-h-screen bg-[#1c1c1c] p-6 text-white md:p-10">
    <Header Data={user} onLogout={onLogout} />
    {error && <p role="alert" className="mt-4 rounded bg-red-900/60 p-3">{error}</p>}
    <CreateTask onCreate={createTask} />
    <AllTask tasks={tasks} />
  </main>
}
export default AdminDashboard
