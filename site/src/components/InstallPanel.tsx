import { useId, useState } from 'react';
import { useCatalog } from '../catalog/CatalogContext';
import type { PluginEntry } from '../catalog/types';
import { en } from '../i18n/en';
import { Command } from './Command';

type ChannelName = 'latest' | 'stable';

export function InstallPanel({ plugin, title = en.install.title }: { plugin: PluginEntry; title?: string }) {
  const { channels } = useCatalog().index;
  const [selected, setSelected] = useState<ChannelName>('latest');
  const group = useId();
  const options: { name: ChannelName; version: string }[] = [
    { name: 'latest', version: plugin.version ?? en.install.noVersion },
    { name: 'stable', version: plugin.stableVersion ?? en.install.notReleased },
  ];
  const addCommand = channels[selected]?.addCommand;
  const installCommand = selected === 'latest' ? plugin.installCommand : plugin.stableInstallCommand;

  return (
    <section className="panel install" aria-labelledby={`${group}-title`}>
      <h2 id={`${group}-title`}>{title}</h2>
      <fieldset className="segmented">
        <legend className="visually-hidden">{en.install.channel}</legend>
        {options.map(({ name, version }) => (
          <label key={name}>
            <input type="radio" name={group} checked={selected === name} onChange={() => setSelected(name)} />
            <span>
              {en.install[name]} <small>{version}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {addCommand && installCommand ? (
        <>
          <p className="step">{en.install.stepAdd}</p>
          <Command text={addCommand} />
          <p className="step">{en.install.stepInstall}</p>
          <Command text={installCommand} />
          {plugin.dependencies.length > 0 && <p className="muted small">{en.install.withDependencies}</p>}
        </>
      ) : (
        <p className="muted">{en.install.noStable}</p>
      )}
    </section>
  );
}
