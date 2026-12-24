import { StateMessage } from '../components/StateMessage';
import { en } from '../i18n/en';
import { Link } from '../router/Link';
import { searchHref } from '../router/router';

export function NotFound() {
  return (
    <div className="page">
      <StateMessage title={en.state.notFoundTitle} body={en.state.notFoundBody}>
        <Link className="button primary" href={searchHref()}>
          {en.search.browseAll}
        </Link>
        <Link className="button" href="#/">
          {en.state.goHome}
        </Link>
      </StateMessage>
    </div>
  );
}
