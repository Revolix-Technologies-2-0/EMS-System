const ROLES = [
  { value: 'OWNER', title: 'Owner', hint: 'Run the company' },
  { value: 'WORKER', title: 'Worker', hint: 'Work for a company' },
]

// Two-option role selector (radio group). value: '' | 'OWNER' | 'WORKER'
export default function RolePicker({ value, onChange, legend = 'I am an', name = 'role' }) {
  return (
    <fieldset className="role-picker">
      <legend>{legend}</legend>
      <div className="role-options">
        {ROLES.map((r) => (
          <label key={r.value} className={`role-option ${value === r.value ? 'role-selected' : ''}`}>
            <input type="radio" name={name} value={r.value} checked={value === r.value} onChange={() => onChange(r.value)} required />
            <strong>{r.title}</strong>
            <small>{r.hint}</small>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
