import { useState, type ReactNode } from 'react';
import { useCatalog } from '../catalog/CatalogContext';
import { pluginsOf } from '../catalog/derive';
import { Command } from '../components/Command';
import { RichText } from '../components/RichText';
import { en } from '../i18n/en';

const text = en.gettingStarted;

function Step({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <li>
      <h2>{title}</h2>
      <p>
        <RichText>{body}</RichText>
      </p>
      {children}
    </li>
  );
}

function LabelledCommand({ label, command }: { label: string; command: string }) {
  return (
    <div className="labelled-command">
      <p className="step">{label}</p>
      <Command text={command} />
    </div>
  );
}

export function GettingStarted() {
  const { index } = useCatalog();
  const plugins = pluginsOf(index);
  const [chosen, setChosen] = useState(plugins[0]?.name);
  const plugin = plugins.find((item) => item.name === chosen);
  const { latest, stable } = index.channels;

  return (
    <div className="page narrow">
      <header className="page-head">
        <h1>{text.title}</h1>
        <p className="lead">
          <RichText>{text.lead}</RichText>
        </p>
      </header>
      <ol className="steps">
        <Step {...text.add}>
          <Command text={latest.addCommand} />
        </Step>
        <Step {...text.install}>
          {plugin ? (
            <>
              <label className="choose">
                {text.choosePlugin}
                <select value={chosen} onChange={(event) => setChosen(event.target.value)}>
                  {plugins.map((item) => (
                    <option key={item.id} value={item.name}>
                      {item.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <Command text={plugin.installCommand} />
            </>
          ) : (
            <p className="muted">{text.noPlugin}</p>
          )}
        </Step>
        <Step {...text.update}>
          <LabelledCommand label={text.update.catalog} command={`/plugin marketplace update ${latest.marketplace}`} />
          {plugin && (
            <LabelledCommand
              label={text.update.plugin}
              command={`claude plugin update ${plugin.name}@${latest.marketplace}`}
            />
          )}
          <p>
            <RichText>{text.update.after}</RichText>
          </p>
        </Step>
        <Step {...text.auto}>
          <ol className="substeps">
            {text.auto.steps.map((step) => (
              <li key={step}>
                <RichText>{step.replace('{marketplace}', latest.marketplace)}</RichText>
              </li>
            ))}
          </ol>
        </Step>
        <Step {...text.stable}>
          {stable ? (
            <>
              {plugin && (
                <LabelledCommand
                  label={text.stable.remove}
                  command={`claude plugin uninstall ${plugin.name}@${latest.marketplace} --prune`}
                />
              )}
              <LabelledCommand label={text.stable.add} command={stable.addCommand} />
              {plugin?.stableInstallCommand && (
                <LabelledCommand label={text.stable.install} command={plugin.stableInstallCommand} />
              )}
            </>
          ) : (
            <p className="muted">{text.stable.unavailable}</p>
          )}
        </Step>
      </ol>
    </div>
  );
}
