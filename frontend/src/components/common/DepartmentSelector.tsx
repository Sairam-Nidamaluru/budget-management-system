
interface DepartmentOption {
  id: number;
  name: string;
  code: string;
  manager_name: string | null;
  is_active: boolean;
}

interface DepartmentSelectorProps {
  value: string;
  onChange: (value: string) => void;
  departments: DepartmentOption[];
  label?: string;
  id?: string;
}

export default function DepartmentSelector({
  value,
  onChange,
  departments,
  label = "Department",
  id = "department-selector",
}: DepartmentSelectorProps) {
  return (
    <div className="budget-department-field">
      <label htmlFor={id}>{label}</label>

      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={departments.length === 0}
      >
        {departments.map((department) => (
          <option
            key={department.id}
            value={String(department.id)}
          >
            {department.name}
          </option>
        ))}
      </select>
    </div>
  );
}
