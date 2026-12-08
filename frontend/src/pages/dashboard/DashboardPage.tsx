import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client';
import { genericErrorKey } from '../../api/errors';
import type { ProfileResponse, StayRequestResponse } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { SearchBar } from '../../components/SearchBar';
import { Spinner } from '../../components/Spinner';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { accountService } from '../../services/mock/accountService';
import { profileService } from '../../services/profileService';
import { stayRequestService } from '../../services/stayRequestService';
import { upcoming } from './dashboardData';
import { OnboardingCards } from './OnboardingCards';
import { ProfileCard } from './ProfileCard';
import { RequestsCard } from './RequestsCard';

interface Requests {
  incoming: StayRequestResponse[] | null;
  outgoing: StayRequestResponse[] | null;
  incomingFailed: boolean;
  outgoingFailed: boolean;
}

const NO_REQUESTS: Requests = { incoming: null, outgoing: null, incomingFailed: false, outgoingFailed: false };

export default function DashboardPage() {
  const { t } = useTranslation();
  const { username } = useAuth();
  useDocumentTitle(t('dashboard.title'));

  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [profileError, setProfileError] = useState<ReturnType<typeof genericErrorKey> | null>(null);
  const [memberSince, setMemberSince] = useState<Date | null>(null);
  const [requests, setRequests] = useState<Requests>(NO_REQUESTS);
  const [people, setPeople] = useState<Record<number, ProfileResponse>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [decideError, setDecideError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    profileService
      .getMyProfile(signal)
      .then(setProfile)
      .catch((error: unknown) => {
        if (!signal.aborted) setProfileError(genericErrorKey(error));
      });

    void Promise.allSettled([stayRequestService.incoming(signal), stayRequestService.outgoing(signal)]).then(
      ([incoming, outgoing]) => {
        if (signal.aborted) return;
        setRequests({
          incoming: incoming.status === 'fulfilled' ? incoming.value : [],
          outgoing: outgoing.status === 'fulfilled' ? outgoing.value : [],
          incomingFailed: incoming.status === 'rejected',
          outgoingFailed: outgoing.status === 'rejected',
        });

        // Names and places of the other people (the requests only carry their usernames).
        const ids = new Set<number>();
        if (incoming.status === 'fulfilled') upcoming(incoming.value).forEach((r) => ids.add(r.travelerProfileId));
        if (outgoing.status === 'fulfilled') upcoming(outgoing.value).forEach((r) => ids.add(r.hostProfileId));
        void Promise.allSettled([...ids].map((id) => profileService.getById(id, signal))).then((results) => {
          if (signal.aborted) return;
          const found: Record<number, ProfileResponse> = {};
          for (const result of results) {
            if (result.status === 'fulfilled') found[result.value.profileId] = result.value;
          }
          setPeople(found);
        });
      },
    );

    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    if (!username) return;
    let active = true;
    void accountService.getMemberSince(username).then((date) => {
      if (active) setMemberSince(date);
    });
    return () => {
      active = false;
    };
  }, [username]);

  const decide = useCallback(
    async (request: StayRequestResponse, decision: 'accept' | 'reject') => {
      setBusyId(request.id);
      setDecideError(null);
      try {
        const updated =
          decision === 'accept' ? await stayRequestService.accept(request.id) : await stayRequestService.reject(request.id);
        setRequests((current) => ({
          ...current,
          incoming: current.incoming?.map((r) => (r.id === updated.id ? updated : r)) ?? null,
        }));
      } catch (error) {
        // 409: someone (another tab) already answered it; reload to show the real state.
        if (error instanceof ApiError && error.status === 409) setReloadKey((key) => key + 1);
        setDecideError(
          error instanceof ApiError && error.status === 409 ? t('dashboard.requests.alreadyAnswered') : t(genericErrorKey(error)),
        );
      } finally {
        setBusyId(null);
      }
    },
    [t],
  );

  return (
    <div className="dashboard">
      <h1 className="visually-hidden">{t('dashboard.title')}</h1>

      <SearchBar variant="wide" />

      {profileError ? (
        <div className="dash-card notice dashboard__error">
          <p className="alert alert--error" role="alert">
            {t(profileError)}
          </p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setProfileError(null);
              setReloadKey((key) => key + 1);
            }}
          >
            {t('common.retry')}
          </button>
        </div>
      ) : !profile ? (
        <Spinner />
      ) : (
        <div className="dashboard__grid">
          <ProfileCard profile={profile} username={username ?? ''} memberSince={memberSince} />

          <div className="dashboard__main">
            <OnboardingCards profile={profile} />

            <div className="dashboard__lists">
              <RequestsCard
                id="upcoming-requests"
                title={t('dashboard.requests.incomingTitle')}
                direction="incoming"
                requests={requests.incoming && upcoming(requests.incoming)}
                failed={requests.incomingFailed}
                people={people}
                emptyText={t('dashboard.requests.incomingEmpty')}
                busyId={busyId}
                error={decideError}
                onDecide={(request, decision) => void decide(request, decision)}
              />
              <RequestsCard
                id="upcoming-stays"
                title={t('dashboard.requests.outgoingTitle')}
                direction="outgoing"
                requests={requests.outgoing && upcoming(requests.outgoing)}
                failed={requests.outgoingFailed}
                people={people}
                emptyText={t('dashboard.requests.outgoingEmpty')}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
