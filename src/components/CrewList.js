export default function CrewList(props) {
  const crew = props.crew || [];

  if (crew.length === 0) {
    return (
      <p className="text-sm text-neutral-500">
        Nobody else has been assigned yet.
      </p>
    );
  }

  return (
    <ul className="space-y-1.5">
      {crew.map(function (member) {
        return (
          <li
            key={member.slotId}
            className="flex flex-wrap items-baseline gap-x-2 text-sm"
          >
            <span className="font-medium text-neutral-900">{member.name}</span>
            <span className="text-neutral-500">{member.position}</span>
            <span className="text-neutral-400">
              reports {member.reportTime}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
