import React from 'react'
import Header from '../../assets/Others/Header'
import TaskListNumbers from '../../assets/Others/TaskListNumbers'

const EmployeeDashboard = ({ data, tasks = [], onLogout }) => {
  const counts = tasks.reduce((result, task) => {
    const status = String(task.status || (task.completed ? 'completed' : task.failed ? 'failed' : task.active ? 'active' : 'new')).toLowerCase()
    if (status.includes('complete')) result.completed++
    else if (status.includes('fail')) result.failed++
    else if (status.includes('active') || status.includes('accept')) result.active++
    else result.newTask++
    return result
  }, { active: 0, newTask: 0, completed: 0, failed: 0 })
  return <main className="min-h-screen bg-[#1c1c1c] p-6 text-white md:p-10">
    <Header Data={data} onLogout={onLogout} />
    <TaskListNumbers Data={{ taskCounts: counts }} />
    <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {tasks.map((task) => <article key={task.id || task._id || `${task.taskTitle}-${task.taskDate}`} className="rounded-xl bg-[#2a2a2a] p-5">
        <div className="flex justify-between gap-3 text-sm text-gray-300"><span>{task.category || task.priority || 'Task'}</span><span>{task.taskDate || task.dueDate || ''}</span></div>
        <h2 className="mt-4 text-xl font-semibold">{task.taskTitle || task.title || 'Untitled task'}</h2>
        <p className="mt-2 text-gray-300">{task.taskDescription || task.description || ''}</p>
        <p className="mt-4 capitalize text-emerald-300">{task.status || (task.completed ? 'Completed' : task.failed ? 'Failed' : task.active ? 'Active' : 'New')}</p>
      </article>)}
      {tasks.length === 0 && <p className="text-gray-300">No tasks have been assigned.</p>}
    </section>
  </main>
}
export default EmployeeDashboard
