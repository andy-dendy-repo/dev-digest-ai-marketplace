import { useCatalog } from '../catalog/CatalogContext';
import { en } from '../i18n/en';
import { formatDate } from '../lib/format';

export function Footer() {
  const { commit, generatedAt, marketplace } = useCatalog().index;
  const date = formatDate(generatedAt);
  return (
    <footer className="site-footer">
      <span>{commit ? en.site.footer(commit.slice(0, 7), date) : en.site.footerNoCommit(date)}</span>
      <a href={`https://github.com/${marketplace.repo}`}>{en.site.source}</a>
    </footer>
  );
}
