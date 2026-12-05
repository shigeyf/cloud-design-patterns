import { Card } from "@/components/ui/card";
import type { Language } from "./language";

export type Architecture = {
  description: string;
  nodes: readonly { name: string; role: string; via?: string; icon?: string; pools?: readonly string[] }[];
  response?: string;
};

export function AzureArchitecture({ architecture, heading, language }: {
  architecture: Architecture;
  heading: string;
  language: Language;
}) {
  return (
    <section className="detail-section" aria-labelledby="azure-heading">
      <h2 id="azure-heading">{heading}</h2>
      <Card as="figure" className="panel architecture" lang={language}>
        <figcaption className="muted">{architecture.description}</figcaption>
        <ol className="architecture-flow" role="list">
          {architecture.nodes.map(({ name, role, via, icon, pools }) => (
            <li key={name}>
              {via && <span className="connector"><span className="connector-arrow" aria-hidden="true" />{via}</span>}
              <div className="service">
                {icon && <img className="service-icon" src={icon} width="44" height="44" alt="" />}
                <strong>{name}</strong>
                <span>{role}</span>
                {pools && <ul className="service-pools" role="list">
                  {pools.map(pool => <li key={pool}>{pool}</li>)}
                </ul>}
              </div>
            </li>
          ))}
        </ol>
        {architecture.response && <p className="architecture-response">{architecture.response}</p>}
      </Card>
    </section>
  );
}
