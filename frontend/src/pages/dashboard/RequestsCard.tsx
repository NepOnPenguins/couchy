import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ProfileResponse, StayRequestResponse } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { formatRelativeDay } from '../../utils/dates';
import { displayName } from './dashboardData';
import { profilePath } from '../../utils/profilePath';

interface RequestsCardProps {
  id: string;
  title: string;
  /** incoming: people who want to stay with me (I can accept or reject). outgoing: requests I sent. */
  direction: 'incoming' | 'outgoing';
  /** null while loading. */
  requests: StayRequestResponse[] | null;
  /** Public profiles of the other people, by profile id (for names and places). */
  people: Record<number, ProfileResponse>;
  failed: boolean;
  emptyText: string;
  /** Id of the request being accepted or rejected. */
  busyId?: number | null;
  error?: string | null;
  onDecide?: (request: StayRequestResponse, decision: 'accept' | 'reject') => void;
}

export function RequestsCard({
  id,
  title,
  direction,
  requests,
  people,
  failed,
  emptyText,
  busyId = null,
  error = null,
  onDecide,
}: RequestsCardProps) {
  const { t, i18n } = useTranslation();

  return (
    <section className="dash-card requests" aria-labelledby={id}>
      <div className="requests__head">
        <h2 id={id}>{title}</h2>
        <Link to="/messages">{t('dashboard.requests.seeAll')}</Link>
      </div>

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}

      {failed ? (
        <p className="requests__empty">{t('dashboard.requests.loadError')}</p>
      ) : requests === null ? (
        <p className="requests__empty">{t('common.loading')}</p>
      ) : requests.length === 0 ? (
        <p className="requests__empty">{emptyText}</p>
      ) : (
        <ul className="requests__list">
          {requests.map((request) => {
            const otherId = direction === 'incoming' ? request.travelerProfileId : request.hostProfileId;
            const otherUsername = direction === 'incoming' ? request.travelerUsername : request.hostUsername;
            const person = people[otherId];
            const name = displayName(person, otherUsername ?? '');
            const city = [person?.location?.city, person?.location?.country].filter(Boolean).join(', ');
            const when = formatRelativeDay(request.createdAt, i18n.language);
            const canDecide = direction === 'incoming' && request.status === 'PENDING' && onDecide;

            return (
              <li key={request.id} className="request">
                <Avatar name={name} />
                <div className="request__body">
                  <div className="request__top">
                    <Link to={profilePath(otherUsername)} className="request__name">
                      {name}
                    </Link>
                    <span className={`status status--${request.status.toLowerCase()}`}>
                      {t(`requestStatus.${request.status}`)}
                    </span>
                  </div>
                  <span className="request__meta">{[city, when].filter(Boolean).join(' · ')}</span>
                  {request.initialMessage && <p className="request__message">“{request.initialMessage}”</p>}
                  {canDecide && (
                    <div className="request__actions">
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        disabled={busyId === request.id}
                        onClick={() => onDecide(request, 'accept')}
                      >
                        {t('dashboard.requests.accept')}
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        disabled={busyId === request.id}
                        onClick={() => onDecide(request, 'reject')}
                      >
                        {t('dashboard.requests.reject')}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
