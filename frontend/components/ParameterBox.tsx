/** Email template placeholders staff can insert, shown as `{name}`. */
export function ParameterBox({ parameters }: { parameters: string[] }) {
  return (
    <div className="mt-6 rounded-md bg-sky-50 px-4 py-3 text-sm text-slate-700">
      <p className="mb-2 font-medium">Available parameters:</p>
      {parameters.length === 0 ? (
        <p className="text-slate-500">No parameters in this template.</p>
      ) : (
        <ul className="space-y-1">
          {parameters.map((param) => (
            <li key={param}>{`{${param}}`}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
