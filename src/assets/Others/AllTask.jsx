export default function AllTask({ tasks = [] }) {
  return <section className="mt-5 rounded bg-[#292929] p-5">
    <h2 className="mb-4 text-xl font-semibold">Tasks</h2>
    {tasks.length === 0 ? <p className="text-gray-300">No tasks found.</p> : <div className="space-y-2">
      {tasks.map((task, index) => <article key={task.id || task._id || index} className="flex flex-wrap items-center justify-between gap-3 rounded bg-[#383838] px-4 py-3">
        <span>{task.assignedTo?.firstName || task.employee?.firstName || task.assignedTo || task.employeeName || 'Unassigned'}</span>
        <strong>{task.taskTitle || task.title || 'Untitled task'}</strong>
        <span className="capitalize">{task.status || 'New'}</span>
      </article>)}
    </div>}
  </section>
}
