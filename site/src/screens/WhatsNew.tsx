import { useCatalog } from '../catalog/CatalogContext';
import { releasesOf } from '../catalog/derive';
import { ReleaseList } from '../components/ReleaseList';
import { en } from '../i18n/en';

export function WhatsNew() {
  const { index } = useCatalog();
  const releases = releasesOf(index);
  return (
    <div className="page">
      <header className="page-head">
        <h1>{en.whatsNew.title}</h1>
        <p className="lead">{en.whatsNew.lead}</p>
      </header>
      {releases.length > 0 ? <ReleaseList releases={releases} /> : <p className="muted">{en.whatsNew.empty}</p>}
    </div>
  );
}
