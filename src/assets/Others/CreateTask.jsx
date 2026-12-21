import { useState } from 'react'

export default function CreateTask({ onCreate }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    setSaving(true); setError('')
    try {
      await onCreate({
        taskTitle: String(values.get('taskTitle')).trim(),
        taskDate: values.get('taskDate'),
        assignedTo: String(values.get('assignedTo')).trim(),
        category: String(values.get('category')).trim(),
        taskDescription: String(values.get('taskDescription')).trim(),
      })
      form.reset()
    } catch (err) { setError(err?.message || 'Could not create task.') }
    finally { setSaving(false) }
  }
  return <form onSubmit={submit} className="mt-7 flex w-full flex-wrap justify-between gap-5 rounded bg-[#292929] p-5">
    <div className="grid flex-1 gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-sm">Task title<input name="taskTitle" required className="rounded border border-gray-500 bg-transparent px-3 py-2" placeholder="Task title" /></label>
      <label className="flex flex-col gap-1 text-sm">Date<input name="taskDate" required type="date" className="rounded border border-gray-500 bg-transparent px-3 py-2" /></label>
      <label className="flex flex-col gap-1 text-sm">Assign to<input name="assignedTo" required className="rounded border border-gray-500 bg-transparent px-3 py-2" placeholder="Employee email or ID" /></label>
      <label className="flex flex-col gap-1 text-sm">Category<input name="category" required className="rounded border border-gray-500 bg-transparent px-3 py-2" placeholder="Design, Dev, etc." /></label>
    </div>
    <div className="flex min-w-64 flex-1 flex-col gap-2">
      <label className="flex flex-col gap-1 text-sm">Description<textarea name="taskDescription" required className="h-28 rounded border border-gray-500 bg-transparent px-3 py-2" /></label>
      {error && <p role="alert" className="text-red-300">{error}</p>}
      <button disabled={saving} className="mt-auto rounded bg-emerald-600 px-5 py-3 disabled:opacity-60">{saving ? 'Creating…' : 'Create task'}</button>
    </div>
  </form>
}
