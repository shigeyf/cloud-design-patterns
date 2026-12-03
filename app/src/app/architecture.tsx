export type Architecture = {
  description: string;
  nodes: readonly { name: string; role: string; via?: string }[];
  response?: string;
};

export function AzureArchitecture({ architecture }: { architecture: Architecture }) {
  return (
    <section className="detail-section" aria-labelledby="azure-heading">
      <h2 id="azure-heading">Azure での構成例</h2>
      <figure className="panel architecture">
        <figcaption className="muted">{architecture.description}</figcaption>
        <ol className="architecture-flow">
          {architecture.nodes.map(({ name, role, via }) => (
            <li key={name}>
              {via && <span className="connector"><span className="connector-arrow" aria-hidden="true" />{via}</span>}
              <div className="service"><strong>{name}</strong><span>{role}</span></div>
            </li>
          ))}
        </ol>
        {architecture.response && <p className="architecture-response">{architecture.response}</p>}
      </figure>
    </section>
  );
}
