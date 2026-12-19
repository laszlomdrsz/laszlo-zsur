<svelte:head>
	<title>Admin - {activeTabLabel}</title>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	type ParticipantInput = { id?: number | null; salutation: string; fullName: string };
	type Invite = PageProps['data']['invites'][number];

	const emptyParticipant = (): ParticipantInput => ({ salutation: '', fullName: '' });
	let createParticipants = $state<ParticipantInput[]>([emptyParticipant()]);
	let createInviteLabel = $state('');
	let editParticipants = $state<Record<number, ParticipantInput[]>>(
		Object.fromEntries(
			data.invites.map((invite) => [
				invite.id,
				invite.participants.length > 0
					? invite.participants.map((participant) => ({
							id: participant.id,
							salutation: participant.salutation,
							fullName: participant.fullName
						}))
					: [emptyParticipant()]
			])
		)
	);
	let editInviteLabels = $state<Record<number, string>>(
		Object.fromEntries(data.invites.map((invite) => [invite.id, invite.inviteLabel]))
	);

	$effect(() => {
		const inviteIds = new Set(data.invites.map((invite) => invite.id));
		let participantsChanged = false;
		let labelsChanged = false;
		const nextParticipants = { ...editParticipants };
		const nextLabels = { ...editInviteLabels };

		for (const invite of data.invites) {
			if (!nextParticipants[invite.id]) {
				nextParticipants[invite.id] =
					invite.participants.length > 0
						? invite.participants.map((participant) => ({
								id: participant.id,
								salutation: participant.salutation,
								fullName: participant.fullName
							}))
						: [emptyParticipant()];
				participantsChanged = true;
			}
			if (!(invite.id in nextLabels)) {
				nextLabels[invite.id] = invite.inviteLabel;
				labelsChanged = true;
			}
		}

		for (const key of Object.keys(nextParticipants)) {
			const inviteId = Number(key);
			if (!inviteIds.has(inviteId)) {
				delete nextParticipants[inviteId];
				participantsChanged = true;
			}
		}
		for (const key of Object.keys(nextLabels)) {
			const inviteId = Number(key);
			if (!inviteIds.has(inviteId)) {
				delete nextLabels[inviteId];
				labelsChanged = true;
			}
		}

		if (participantsChanged) editParticipants = nextParticipants;
		if (labelsChanged) editInviteLabels = nextLabels;
	});

	function filledParticipantCount(participants: ParticipantInput[]) {
		return participants.filter((participant) => participant.salutation || participant.fullName).length;
	}

	function invitePathPart(slug: string, accessKey: string) {
		return `${slug}--${accessKey}`;
	}

	function inviteLink(slug: string, accessKey: string) {
		return `${data.origin}/meghivo/${invitePathPart(slug, accessKey)}`;
	}

	function resetCreateParticipants() {
		createParticipants = [emptyParticipant()];
	}

	function addParticipantRow(participants: ParticipantInput[]) {
		participants.push(emptyParticipant());
	}

	function removeParticipantRow(participants: ParticipantInput[], index: number) {
		if (participants.length === 1) {
			participants[0] = emptyParticipant();
			return;
		}
		participants.splice(index, 1);
	}

	function openCreateModal() {
		resetCreateParticipants();
		createInviteLabel = '';
		(document.getElementById('create-modal') as HTMLDialogElement)?.showModal();
	}

	function openEditModal(invite: Invite) {
		editParticipants[invite.id] =
			invite.participants.length > 0
				? invite.participants.map((participant) => ({
						id: participant.id,
						salutation: participant.salutation,
						fullName: participant.fullName
					}))
				: [emptyParticipant()];
		editInviteLabels[invite.id] = invite.inviteLabel;
		(document.getElementById(`edit-modal-${invite.id}`) as HTMLDialogElement)?.showModal();
	}

	function openListModal(id: string) {
		(document.getElementById(id) as HTMLDialogElement)?.showModal();
	}

	function closeListDialog(event?: Event) {
		const target = event?.target as HTMLElement | null;
		const currentTarget = event?.currentTarget as HTMLElement | null;
		const dialog =
			(currentTarget instanceof HTMLDialogElement
				? currentTarget
				: (target?.closest('dialog') as HTMLDialogElement | null)) ?? null;
		dialog?.close();
	}

	async function copyInviteLink(slug: string, accessKey: string) {
		const link = inviteLink(slug, accessKey);
		try {
			await navigator.clipboard.writeText(link);
		} catch {
			// no-op
		}
	}

	function attendanceIcon(value: 'igen' | 'nem' | 'talan' | null) {
		if (value === 'igen') return '✅';
		if (value === 'nem') return '❌';
		if (value === 'talan') return '🤔';
		return '➖';
	}

	function attendanceLabel(value: 'igen' | 'nem' | 'talan' | null) {
		if (value === 'igen') return 'Jön';
		if (value === 'nem') return 'Nem jön';
		if (value === 'talan') return 'Talán jön';
		return 'Nincs megadva';
	}

	function sleepoverIcon(value: 'igen' | 'nem' | 'talan' | null) {
		if (value === 'igen') return '🌙';
		if (value === 'nem') return '☀️';
		if (value === 'talan') return '🤔';
		return '➖';
	}

	function sleepoverLabel(value: 'igen' | 'nem' | 'talan' | null) {
		if (value === 'igen') return 'Ott alszik';
		if (value === 'nem') return 'Nem alszik ott';
		if (value === 'talan') return 'Ottalvás bizonytalan';
		return 'Nincs megadva';
	}

	type AdminTab = 'invites' | 'timeline' | 'foods' | 'activity' | 'changes';
	type ChangeWindow = 'today' | 'yesterday' | 'last7' | 'older';
	type ChangeMergeMinutes = 10 | 30 | 60 | 120 | 1440;
	type StatusListTab = 'yes' | 'maybe' | 'no' | 'unknown';
	type SleepoverListTab = 'yes' | 'maybe' | 'ha_jon' | 'no' | 'unknown';
	let activeTab = $state<AdminTab>(data.activeTab ?? 'invites');
	let changeWindow = $state<ChangeWindow>(data.changeWindow ?? 'today');
	let changeMergeMinutes = $state<ChangeMergeMinutes>(
		data.changeMergeMinutes === 10 ||
			data.changeMergeMinutes === 30 ||
			data.changeMergeMinutes === 60 ||
			data.changeMergeMinutes === 120 ||
			data.changeMergeMinutes === 1440
			? data.changeMergeMinutes
			: 1440
	);
	let isRefreshing = $state(false);
	let isTabLoading = $state(false);
	let loadingTab = $state<AdminTab | null>(null);
	let isLoadingMoreChanges = $state(false);
	const tabLabels: Record<AdminTab, string> = {
		invites: 'Meghívók',
		timeline: 'Részvétel',
		foods: 'Ételek',
		activity: 'Hozzájárulások',
		changes: 'Aktivitás'
	};
	const activeTabLabel = $derived(tabLabels[activeTab]);
	let attendanceListTab = $state<StatusListTab>('yes');
	let sleepoverListTab = $state<SleepoverListTab>('yes');

	function isAdminTab(value: string | null): value is AdminTab {
		return (
			value === 'invites' ||
			value === 'timeline' ||
			value === 'foods' ||
			value === 'activity' ||
			value === 'changes'
		);
	}

	function isChangeWindow(value: string | null): value is ChangeWindow {
		return value === 'today' || value === 'yesterday' || value === 'last7' || value === 'older';
	}

	function isChangeMergeMinutes(value: number): value is ChangeMergeMinutes {
		return value === 10 || value === 30 || value === 60 || value === 120 || value === 1440;
	}

	function updateUrlState(
		tab: AdminTab,
		resetChangeLimit = false,
		changeWindowOverride?: ChangeWindow
	) {
		const url = new URL(window.location.href);
		url.searchParams.set('tab', tab);
		url.searchParams.delete('refresh');
		if (tab === 'changes') {
			url.searchParams.set('changeWindow', changeWindowOverride ?? changeWindow);
			url.searchParams.set('changeMergeMinutes', String(changeMergeMinutes));
			if (resetChangeLimit) {
				url.searchParams.delete('changeEventsLimit');
			}
		} else {
			url.searchParams.delete('changeWindow');
			url.searchParams.delete('changeEventsLimit');
		}
		return `${url.pathname}?${url.searchParams.toString()}`;
	}

	$effect(() => {
		if (isTabLoading) return;
		if (data.activeTab && activeTab !== data.activeTab) {
			activeTab = data.activeTab;
		}
		if (data.activeTab === 'changes' && data.changeWindow && changeWindow !== data.changeWindow) {
			changeWindow = data.changeWindow;
		}
		const mergeMinutes = Number(data.changeMergeMinutes ?? NaN);
		if (data.activeTab === 'changes' && isChangeMergeMinutes(mergeMinutes) && changeMergeMinutes !== mergeMinutes) {
			changeMergeMinutes = mergeMinutes;
		}
	});

	async function refreshTabContent(
		tab: AdminTab,
		resetChangeLimit = false,
		changeWindowOverride?: ChangeWindow
	) {
		if (isTabLoading && loadingTab === tab) return;
		isTabLoading = true;
		loadingTab = tab;
		isRefreshing = true;
		try {
			await goto(updateUrlState(tab, resetChangeLimit, changeWindowOverride), {
				replaceState: true,
				reset: false,
				invalidateAll: true
			});
		} finally {
			isRefreshing = false;
			isTabLoading = false;
			loadingTab = null;
		}
	}

	async function selectTab(tab: AdminTab) {
		if (activeTab === tab) return;
		await refreshTabContent(tab);
	}

	function selectChangeWindow(nextChangeWindow: ChangeWindow) {
		if (changeWindow === nextChangeWindow) return;
		changeWindow = nextChangeWindow;
		if (activeTab !== 'changes' || isTabLoading) return;
		void refreshTabContent('changes', true, nextChangeWindow);
	}

	function selectChangeMergeMinutes(nextValue: ChangeMergeMinutes) {
		if (changeMergeMinutes === nextValue) return;
		changeMergeMinutes = nextValue;
		if (activeTab !== 'changes' || isTabLoading) return;
		void refreshTabContent('changes', true);
	}

	async function refreshActiveTab() {
		if (isTabLoading) return;
		isTabLoading = true;
		loadingTab = activeTab;
		isRefreshing = true;
		try {
			await invalidateAll();
		} finally {
			isRefreshing = false;
			isTabLoading = false;
			loadingTab = null;
		}
	}

	async function loadMoreChanges() {
		if (!data.hasMoreChangeBatches || isLoadingMoreChanges) return;
		isLoadingMoreChanges = true;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('tab', 'changes');
			url.searchParams.set('changeWindow', changeWindow);
			url.searchParams.set('changeMergeMinutes', String(changeMergeMinutes));
			url.searchParams.set('changeEventsLimit', String(data.nextChangeEventsLimit));
			await goto(`${url.pathname}?${url.searchParams.toString()}`, {
				replaceState: true,
				reset: false,
				invalidateAll: true
			});
		} finally {
			isLoadingMoreChanges = false;
		}
	}

	onMount(() => {
		document.body.classList.add('admin-page');
		const createdInviteId =
			typeof form?.inviteCreatedId === 'number' && Number.isInteger(form.inviteCreatedId)
				? form.inviteCreatedId
				: null;
		if (createdInviteId !== null) {
			const createdInvite = data.invites.find((invite) => invite.id === createdInviteId);
			if (createdInvite) {
				activeTab = 'invites';
				window.history.replaceState(window.history.state, '', updateUrlState('invites'));
				openEditModal(createdInvite);
			}
		}
		return () => {
			if (adminFeedbackTimer) {
				clearTimeout(adminFeedbackTimer);
				adminFeedbackTimer = null;
			}
			document.body.classList.remove('admin-page');
		};
	});

	const timelineSlots = [
		...Array.from({ length: 11 }, (_, index) => {
			const hour = 14 + index;
			return {
				hour,
				label: `${String(hour).padStart(2, '0')}:00`
			};
		}),
		{ hour: 27, label: 'Hajnal' },
		{ hour: 30, label: 'Reggel' },
		{ hour: 33, label: 'Délelőtt' },
		{ hour: 36, label: 'Délben' },
		{ hour: 38, label: 'Végig' }
	] as const;

	const allParticipants = $derived(data.invites.flatMap((invite) => invite.participants));
	type InviteSortMode = 'love' | 'newest' | 'latestActivity';
	let inviteSearch = $state('');
	let inviteSortMode = $state<InviteSortMode>('love');
	type AdminFeedbackTone = 'idle' | 'saving' | 'success' | 'error';
	let adminFeedbackTone = $state<AdminFeedbackTone>('idle');
	let adminFeedbackText = $state('');
	let adminFeedbackTimer: ReturnType<typeof setTimeout> | null = null;

	function setAdminFeedback(tone: AdminFeedbackTone, text: string, autoHideMs = 0) {
		adminFeedbackTone = tone;
		adminFeedbackText = text;
		if (adminFeedbackTimer) {
			clearTimeout(adminFeedbackTimer);
			adminFeedbackTimer = null;
		}
		if (autoHideMs > 0) {
			adminFeedbackTimer = setTimeout(() => {
				adminFeedbackTone = 'idle';
				adminFeedbackText = '';
				adminFeedbackTimer = null;
			}, autoHideMs);
		}
	}

	function actionPath(actionUrl: URL | string | null | undefined) {
		return String(actionUrl ?? '');
	}

	function actionLabelFromUrl(actionUrl: URL | string | null | undefined) {
		const path = actionPath(actionUrl);
		if (path.includes('createInvite')) return 'Létrehozás';
		if (path.includes('deleteInvite')) return 'Törlés';
		return 'Mentés';
	}

	const adminActionEnhance: SubmitFunction = ({ action, formElement }) => {
		const path = actionPath(action);
		const actionLabel = actionLabelFromUrl(action);
		return async ({ update, result }) => {
			setAdminFeedback('saving', `${actionLabel} folyamatban...`);
			await update({ reset: false, invalidateAll: result.type === 'success' });
			if (result.type === 'success') {
				if (path.includes('saveInvite')) {
					(formElement.closest('dialog') as HTMLDialogElement | null)?.close();
				}
				setAdminFeedback('success', `${actionLabel} sikeres.`, 2200);
				return;
			}
			if (result.type === 'failure') {
				const message =
					result.data && typeof result.data === 'object' && 'error' in result.data
						? String(result.data.error)
						: `${actionLabel} sikertelen.`;
				setAdminFeedback('error', message);
				return;
			}
			if (result.type === 'error') {
				setAdminFeedback('error', `${actionLabel} közben hiba történt.`);
			}
		};
	};

	const createInviteEnhance: SubmitFunction = ({ action }) => {
		const actionLabel = actionLabelFromUrl(action);
		return async ({ result, update }) => {
			setAdminFeedback('saving', `${actionLabel} folyamatban...`);
			const createdId =
				result.type === 'success' &&
				result.data &&
				'inviteCreatedId' in result.data &&
				typeof result.data.inviteCreatedId === 'number'
					? result.data.inviteCreatedId
					: null;

			await update({ reset: false, invalidateAll: result.type === 'success' });
			if (result.type === 'failure') {
				const message =
					result.data && typeof result.data === 'object' && 'error' in result.data
						? String(result.data.error)
						: `${actionLabel} sikertelen.`;
				setAdminFeedback('error', message);
				return;
			}
			if (result.type === 'error') {
				setAdminFeedback('error', `${actionLabel} közben hiba történt.`);
				return;
			}
			if (createdId === null) {
				setAdminFeedback('error', 'A létrehozás sikerült, de nem találtam az új meghívót.');
				return;
			}
			setAdminFeedback('success', `${actionLabel} sikeres.`, 2200);
			(document.getElementById('create-modal') as HTMLDialogElement | null)?.close();
			await tick();
			const createdInvite =
				data.invites.find((invite) => invite.id === createdId) ??
				[...data.invites].sort((a, b) => b.id - a.id)[0] ??
				null;
			if (createdInvite) {
				activeTab = 'invites';
				window.history.replaceState(window.history.state, '', updateUrlState('invites'));
				openEditModal(createdInvite);
			}
		};
	};

	function normalizeSearchText(value: string) {
		return value
			.toLowerCase()
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.trim();
	}

	const visibleInvites = $derived.by(() => {
		const query = normalizeSearchText(inviteSearch);
		let list = [...data.invites];
		if (query.length > 0) {
			list = list.filter((invite) => {
				const inviteName = normalizeSearchText(invite.inviteLabel ?? '');
				const participantNames = invite.participants
					.map((participant) => normalizeSearchText(participant.fullName || participant.salutation || ''))
					.join(' ');
				return inviteName.includes(query) || participantNames.includes(query);
			});
		}
		if (inviteSortMode === 'newest') {
			return list.sort((a, b) => b.id - a.id);
		}
		if (inviteSortMode === 'latestActivity') {
			return list.sort((a, b) => (b.lastActivityTs ?? 0) - (a.lastActivityTs ?? 0) || b.id - a.id);
		}
		return list.sort(
			(a, b) => (b.loveTapCount ?? 0) - (a.loveTapCount ?? 0) || b.id - a.id
		);
	});
	const relevantParticipants = $derived(
		allParticipants.filter((participant) => participant.attendance === 'igen' || participant.attendance === 'talan')
	);
	const comingParticipants = $derived(relevantParticipants);

	function participantFlagRange(match: (participant: (typeof allParticipants)[number]) => boolean) {
		return intervalLabel(
			comingParticipants.filter((participant) => match(participant) && participant.attendance === 'igen').length,
			comingParticipants.filter((participant) => match(participant) && participant.attendance === 'talan').length
		);
	}

	function parseHour(raw: string | null): number | null {
		if (!raw) return null;
		const parsed = Number(raw);
		return Number.isFinite(parsed) ? parsed : null;
	}

	function isWithinInterval(hour: number, arrival: number, departure: number): boolean {
		if (hour === 38) return arrival <= hour && departure >= hour;
		return arrival <= hour && departure > hour;
	}

	function isCertainAtSlot(
		participant: { attendance: string | null; arrivalHour: string | null; departureHour: string | null },
		hour: number
	): boolean {
		const arrival = parseHour(participant.arrivalHour);
		const departure = parseHour(participant.departureHour);
		if (participant.attendance !== 'igen' || arrival === null || departure === null) return false;
		return isWithinInterval(hour, arrival, departure);
	}

	function isMaybeAtSlot(
		participant: { attendance: string | null; arrivalHour: string | null; departureHour: string | null },
		hour: number
	): boolean {
		const arrival = parseHour(participant.arrivalHour);
		const departure = parseHour(participant.departureHour);
		const hasPartialInterval = (arrival === null) !== (departure === null);
		const hasNoInterval = arrival === null && departure === null;
		const qualifiesAsMaybe =
			participant.attendance === 'talan' ||
			(participant.attendance === 'igen' && (hasPartialInterval || hasNoInterval));
		if (!qualifiesAsMaybe) return false;
		const resolvedArrival = arrival ?? 14;
		const resolvedDeparture = departure ?? 38;
		return isWithinInterval(hour, resolvedArrival, resolvedDeparture);
	}

	const timelineRows = $derived(
		timelineSlots.map((slot) => ({
			...slot,
			certainCount: relevantParticipants.filter((participant) => isCertainAtSlot(participant, slot.hour)).length,
			maybeCount: relevantParticipants.filter((participant) => isMaybeAtSlot(participant, slot.hour)).length
		}))
	);
	const timelineMax = $derived(Math.max(1, ...timelineRows.map((row) => row.certainCount + row.maybeCount)));
	const partialIntervalCount = $derived(
		relevantParticipants.filter((participant) => {
			const arrival = parseHour(participant.arrivalHour);
			const departure = parseHour(participant.departureHour);
			return (arrival === null) !== (departure === null);
		}).length
	);
	const noIntervalCount = $derived(
		relevantParticipants.filter((participant) => !participant.arrivalHour && !participant.departureHour).length
	);

	function timelineCertainWidth(certainCount: number) {
		return `${(certainCount / timelineMax) * 100}%`;
	}

	function timelineMaybeWidth(maybeCount: number) {
		return `${(maybeCount / timelineMax) * 100}%`;
	}

	function timelineMaybeOffset(certainCount: number) {
		return `${(certainCount / timelineMax) * 100}%`;
	}

	function timelineBarClass(certainCount: number, maybeCount: number) {
		const total = certainCount + maybeCount;
		if (total === 0) return 'is-empty';
		return '';
	}

	function nonEmptyCount(values: Array<string | null | undefined>) {
		return values.filter((value) => (value ?? '').trim().length > 0).length;
	}

	type ActivitiesSection = 'activity' | 'toolsGames';
	type DressUpChoice = 'beoltozom' | 'kioltozom' | 'feloltozom';

	function parseInviteActivitiesBySection(raw: string): Record<ActivitiesSection, string> {
		const result: Record<ActivitiesSection, string> = { activity: '', toolsGames: '' };
		const trimmed = raw.trim();
		if (!trimmed) return result;
		const lines = trimmed
			.split('\n')
			.map((line) => line.trim())
			.filter(Boolean);
		let matchedAny = false;
		for (const line of lines) {
			if (line.toLowerCase().startsWith('tevékenység:')) {
				result.activity = line.slice('Tevékenység:'.length).trim();
				if (result.activity) matchedAny = true;
				continue;
			}
			if (line.toLowerCase().startsWith('eszközök, játékok:')) {
				result.toolsGames = line.slice('Eszközök, játékok:'.length).trim();
				if (result.toolsGames) matchedAny = true;
			}
		}
		if (!matchedAny) result.activity = trimmed;
		return result;
	}

	const inviteActivitiesBySection = $derived(
		data.invites.map((invite) => ({
			invite,
			sections: parseInviteActivitiesBySection(invite.activitiesNotes ?? '')
		}))
	);
	function sectionRangeLabel(section: ActivitiesSection) {
		const withSection = inviteActivitiesBySection.filter(
			(entry) => (entry.sections[section] ?? '').trim().length > 0
		);
		return intervalLabel(
			withSection.filter((entry) => inviteAttendanceState(entry.invite) === 'igen').length,
			withSection.filter((entry) => inviteAttendanceState(entry.invite) === 'talan').length
		);
	}
	const activityIdeasRange = $derived(sectionRangeLabel('activity'));
	const toolsGamesRange = $derived(sectionRangeLabel('toolsGames'));
	function parseDressUpChoices(value: string): Record<DressUpChoice, boolean> {
		if (!/^[01]{3}$/.test(value)) {
			return { beoltozom: false, kioltozom: false, feloltozom: false };
		}
		return {
			beoltozom: value[0] === '1',
			kioltozom: value[1] === '1',
			feloltozom: value[2] === '1'
		};
	}
	const extrasSummary = $derived(
		data.invites.reduce(
			(summary, invite) => {
				const choices = parseDressUpChoices((invite.dressUpChoices ?? '').trim());
				if (choices.beoltozom) summary.beoltozom += 1;
				if (choices.kioltozom) summary.kioltozom += 1;
				if (choices.feloltozom) summary.feloltozom += 1;
				summary.loveTapCount += Math.max(0, Number(invite.loveTapCount ?? 0));
				return summary;
			},
			{ beoltozom: 0, kioltozom: 0, feloltozom: 0, loveTapCount: 0 }
		)
	);

	type HelperSummary = { key: string; label: string; range: string };
	const helperRoleLabels = {
		helpKitchen: 'Konyhafőnök',
		helpHost: 'Házigazdai segítő',
		helpContact: 'Kapcsolattartó',
		helpDecor: 'Dekorációs segítő',
		filmCameraEdit: 'Operatőr és vágó',
		filmStoryDirect: 'Forgatókönyvíró és rendező'
	} as const;
	const roleCategoryDefinitions = [
		{
			key: 'organizing',
			label: 'Segítség a szervezésben',
			roles: [
				{ key: 'helpKitchen', label: helperRoleLabels.helpKitchen },
				{ key: 'helpHost', label: helperRoleLabels.helpHost },
				{ key: 'helpContact', label: helperRoleLabels.helpContact },
				{ key: 'helpDecor', label: helperRoleLabels.helpDecor }
			]
		},
		{
			key: 'film',
			label: 'Közös filmforgatás',
			roles: [
				{ key: 'filmCameraEdit', label: helperRoleLabels.filmCameraEdit },
				{ key: 'filmStoryDirect', label: helperRoleLabels.filmStoryDirect }
			]
		}
	] as const;
	const organizerHelperSummary = $derived<HelperSummary[]>([
		{
			key: 'kitchen',
			label: 'Konyhafőnök',
			range: participantFlagRange((participant) => participant.helpKitchen)
		},
		{
			key: 'host',
			label: 'Házigazdai segítő',
			range: participantFlagRange((participant) => participant.helpHost)
		},
		{
			key: 'contact',
			label: 'Kapcsolattartó',
			range: participantFlagRange((participant) => participant.helpContact)
		},
		{
			key: 'decor',
			label: 'Dekorációs segítő',
			range: participantFlagRange((participant) => participant.helpDecor)
		}
	]);
	const filmHelperSummary = $derived<HelperSummary[]>([
		{
			key: 'filmCameraEdit',
			label: 'Operatőr és vágó',
			range: participantFlagRange((participant) => participant.filmCameraEdit)
		},
		{
			key: 'filmStoryDirect',
			label: 'Forgatókönyvíró és rendező',
			range: participantFlagRange((participant) => participant.filmStoryDirect)
		}
	]);

	const sleepoverDetails = $derived({
		yes: allParticipants
			.filter((participant) => effectiveSleepover(participant) === 'igen')
			.map((participant) => participantDisplayName(participant)),
		maybe: allParticipants
			.filter((participant) => effectiveSleepover(participant) === 'talan')
			.map((participant) => participantDisplayName(participant)),
		ha_jon: allParticipants
			.filter((participant) => effectiveSleepover(participant) === 'ha_jon')
			.map((participant) => participantDisplayName(participant)),
		no: allParticipants
			.filter((participant) => effectiveSleepover(participant) === 'nem')
			.map((participant) => participantDisplayName(participant))
	});

	const attendanceDetails = $derived({
		yes: allParticipants
			.filter((participant) => participant.attendance === 'igen')
			.map((participant) => participantDisplayName(participant)),
		maybe: allParticipants
			.filter((participant) => participant.attendance === 'talan')
			.map((participant) => participantDisplayName(participant)),
		no: allParticipants
			.filter((participant) => participant.attendance === 'nem')
			.map((participant) => participantDisplayName(participant)),
		unknown: allParticipants
			.filter((participant) => participant.attendance === null)
			.map((participant) => participantDisplayName(participant))
	});

	const attendanceSummary = $derived({
		yes: attendanceDetails.yes.length,
		maybe: attendanceDetails.maybe.length,
		no: attendanceDetails.no.length,
		unknown: attendanceDetails.unknown.length
	});
	const activeAttendanceNames = $derived(attendanceDetails[attendanceListTab]);
	const sleepoverDetailsWithUnknown = $derived({
		yes: sleepoverDetails.yes,
		maybe: sleepoverDetails.maybe,
		ha_jon: sleepoverDetails.ha_jon,
		no: sleepoverDetails.no,
		unknown: allParticipants
			.filter((participant) => effectiveSleepover(participant) === null)
			.map((participant) => participantDisplayName(participant))
	});
	const sleepoverSummaryWithUnknown = $derived({
		yes: sleepoverDetailsWithUnknown.yes.length,
		maybe: sleepoverDetailsWithUnknown.maybe.length,
		ha_jon: sleepoverDetailsWithUnknown.ha_jon.length,
		no: sleepoverDetailsWithUnknown.no.length,
		unknown: sleepoverDetailsWithUnknown.unknown.length
	});
	const activeSleepoverNames = $derived(sleepoverDetailsWithUnknown[sleepoverListTab]);

	function intervalLabel(certainCount: number, maybeCount: number) {
		const upperBound = certainCount + maybeCount;
		return upperBound === certainCount ? `${certainCount}` : `${certainCount}-${upperBound}`;
	}
	const attendanceRangeLabel = $derived(intervalLabel(attendanceSummary.yes, attendanceSummary.maybe));
	const sleepoverRangeLabel = $derived(
		intervalLabel(sleepoverSummaryWithUnknown.yes, sleepoverSummaryWithUnknown.maybe + sleepoverSummaryWithUnknown.ha_jon)
	);
	const rulesNotAcceptedInvites = $derived(
		data.invites.filter((invite) => !invite.rulesAccepted).map((invite) => inviteContributorName(invite))
	);

	function inviteContributorName(invite: Invite) {
		const participantNames = invite.participants
			.map((participant) => participant.fullName || participant.salutation)
			.filter(Boolean)
			.join(', ');
		return participantNames || invite.inviteLabel || 'Meghívó';
	}

	function participantDisplayName(participant: Invite['participants'][number]) {
		return participant.fullName || participant.salutation || '—';
	}

	function effectiveSleepover(participant: Invite['participants'][number]): 'igen' | 'nem' | 'talan' | 'ha_jon' | null {
		if (participant.attendance === 'nem') return 'nem';
		if (participant.attendance === 'talan' && participant.sleepover === 'igen') return 'ha_jon';
		return participant.sleepover;
	}

	function participantRoleLabels(participant: Invite['participants'][number]) {
		return roleCategoryDefinitions.flatMap((category) =>
			category.roles.filter((role) => participant[role.key]).map((role) => role.label)
		);
	}

	type ContributionAttendance = 'igen' | 'nem' | 'talan' | null;

	function inviteAttendanceState(invite: Invite): ContributionAttendance {
		const statuses = invite.participants.map((participant) => participant.attendance);
		if (statuses.includes('igen')) return 'igen';
		if (statuses.includes('talan')) return 'talan';
		if (statuses.includes('nem')) return 'nem';
		return null;
	}

	function contributionStatusClass(attendance: ContributionAttendance) {
		if (attendance === 'nem') return 'is-no';
		if (attendance === 'talan') return 'is-maybe';
		return '';
	}

	function contributionRangeLabel(items: { attendance: ContributionAttendance }[]) {
		return intervalLabel(
			items.filter((item) => item.attendance === 'igen').length,
			items.filter((item) => item.attendance === 'talan').length
		);
	}

	type NamedContribution = { id: number; name: string; value: string; attendance: ContributionAttendance };
	type InviteActivityBadge = { key: string; icon: string; label: string; entries: string[] };

	function splitNonEmptyLines(value: string): string[] {
		return value
			.split('\n')
			.map((line) => line.trim())
			.filter((line) => line.length > 0);
	}

	function formatMainDishBadgeEntries(invite: Invite): string[] {
		return splitNonEmptyLines(invite.mainDish ?? '');
	}

	function inviteActivityBadges(invite: Invite): InviteActivityBadge[] {
		const badges: InviteActivityBadge[] = [];
		const mainDishEntries = formatMainDishBadgeEntries(invite);
		const otherFoodEntries = splitNonEmptyLines(invite.otherFood ?? '');
		const activities = parseInviteActivitiesBySection(invite.activitiesNotes ?? '');
		if (mainDishEntries.length > 0) {
			badges.push({
				key: 'mainDish',
				icon: '🍲',
				label: 'Főételek',
				entries: mainDishEntries
			});
		}
		if (otherFoodEntries.length > 0) {
			badges.push({
				key: 'otherFood',
				icon: '🍰',
				label: 'Finomságok',
				entries: otherFoodEntries
			});
		}
		if (activities.activity.length > 0) {
			badges.push({
				key: 'activities',
				icon: '🎯',
				label: 'Tevékenységek',
				entries: splitNonEmptyLines(activities.activity)
			});
		}
		if (activities.toolsGames.length > 0) {
			badges.push({
				key: 'toolsGames',
				icon: '🧩',
				label: 'Eszközök, játékok',
				entries: splitNonEmptyLines(activities.toolsGames)
			});
		}
		if ((invite.loveTapCount ?? 0) > 0) {
			badges.push({
				key: 'loveTap',
				icon: '❤️',
				label: `Szeretlek gomb (${invite.loveTapCount})`,
				entries: [`Összesen: ${invite.loveTapCount}`]
			});
		}
		return badges;
	}

	const mainDishDetails = $derived<NamedContribution[]>(
		data.invites
			.map((invite) => ({
				id: invite.id,
				name: inviteContributorName(invite),
				value: (invite.mainDish ?? '').trim(),
				attendance: inviteAttendanceState(invite)
			}))
			.filter((item) => item.value.length > 0)
	);
	const otherFoodDetails = $derived<NamedContribution[]>(
		data.invites
			.map((invite) => ({
				id: invite.id,
				name: inviteContributorName(invite),
				value: (invite.otherFood ?? '').trim(),
				attendance: inviteAttendanceState(invite)
			}))
			.filter((item) => item.value.length > 0)
	);
	const activityProgramDetails = $derived<NamedContribution[]>(
		inviteActivitiesBySection
			.map((entry) => ({
				id: entry.invite.id,
				name: inviteContributorName(entry.invite),
				value: entry.sections.activity.trim(),
				attendance: inviteAttendanceState(entry.invite)
			}))
			.filter((item) => item.value.length > 0)
	);
	const activityToolsGamesDetails = $derived<NamedContribution[]>(
		inviteActivitiesBySection
			.map((entry) => ({
				id: entry.invite.id,
				name: inviteContributorName(entry.invite),
				value: entry.sections.toolsGames.trim(),
				attendance: inviteAttendanceState(entry.invite)
			}))
			.filter((item) => item.value.length > 0)
	);
	const roleCategoryDetails = $derived(
		roleCategoryDefinitions.map((category) => ({
			...category,
			roles: category.roles.map((role) => ({
				...role,
				people: data.invites
					.flatMap((invite) => invite.participants)
					.filter((participant) => participant[role.key])
					.map((participant) => ({
						id: participant.id,
						name: participantDisplayName(participant),
						attendance: participant.attendance
					}))
			}))
		}))
	);
	const hasDetailedActivityData = $derived(
		activityProgramDetails.length > 0 ||
			activityToolsGamesDetails.length > 0 ||
			roleCategoryDetails.some((category) => category.roles.some((role) => role.people.length > 0))
	);
	const dateTimeFormatter = new Intl.DateTimeFormat('hu-HU', {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit'
	});

	function formatChangeInterval(startedAt: string, lastModifiedAt: string) {
		const started = Date.parse(startedAt);
		const ended = Date.parse(lastModifiedAt);
		if (!Number.isFinite(started) || !Number.isFinite(ended)) {
			return lastModifiedAt;
		}
		const startedText = dateTimeFormatter.format(new Date(started));
		const endedText = dateTimeFormatter.format(new Date(ended));
		return startedText === endedText ? endedText : `${startedText} – ${endedText}`;
	}

	function formatScheduleHour(value: string) {
		const normalized = value.trim();
		const parsed = Number(normalized);
		if (!Number.isFinite(parsed)) return normalized;
		if (parsed >= 14 && parsed <= 24) return `${String(parsed).padStart(2, '0')}:00`;
		if (parsed === 27) return 'Hajnal';
		if (parsed === 30) return 'Reggel';
		if (parsed === 33) return 'Délelőtt';
		if (parsed === 36) return 'Délben';
		if (parsed === 38) return 'Végig';
		return normalized;
	}

	function formatActivityResultValue(label: string, value: string) {
		if (!label.includes('· Idő')) return value;
		const parts = value.split('→').map((part) => part.trim());
		if (parts.length !== 2) return value;
		return `${formatScheduleHour(parts[0])} → ${formatScheduleHour(parts[1])}`;
	}

	const visibleChangeBatches = $derived(
		data.changeBatches
	);
</script>

<main>
	<div class="admin-topbar">
		<div class="admin-topbar-left">
			<h1 class="admin-title">Admin</h1>
			{#if data.isAdmin}
				<div class="admin-tabs admin-tabs--top" role="tablist" aria-label="Admin nézetek">
					<button
						type="button"
						class="admin-tab-pill"
						role="tab"
						class:tab-active={activeTab === 'invites'}
						aria-selected={activeTab === 'invites'}
						disabled={isTabLoading}
						onclick={() => selectTab('invites')}
					>
						Meghívók
					</button>
					<button
						type="button"
						class="admin-tab-pill"
						role="tab"
						class:tab-active={activeTab === 'timeline'}
						aria-selected={activeTab === 'timeline'}
						disabled={isTabLoading}
						onclick={() => selectTab('timeline')}
					>
						Részvétel
					</button>
					<button
						type="button"
						class="admin-tab-pill"
						role="tab"
						class:tab-active={activeTab === 'foods'}
						aria-selected={activeTab === 'foods'}
						disabled={isTabLoading}
						onclick={() => selectTab('foods')}
					>
						Ételek
					</button>
					<button
						type="button"
						class="admin-tab-pill"
						role="tab"
						class:tab-active={activeTab === 'activity'}
						aria-selected={activeTab === 'activity'}
						disabled={isTabLoading}
						onclick={() => selectTab('activity')}
					>
						Hozzájárulások
					</button>
					<button
						type="button"
						class="admin-tab-pill"
						role="tab"
						class:tab-active={activeTab === 'changes'}
						aria-selected={activeTab === 'changes'}
						disabled={isTabLoading}
						onclick={() => selectTab('changes')}
					>
						Aktivitás
					</button>
				</div>
			{/if}
		</div>
		{#if data.isAdmin}
			<div class="admin-topbar-actions">
				<button
					type="button"
					class="refresh-mini"
					onclick={refreshActiveTab}
					disabled={isRefreshing || isTabLoading}
					aria-label="Aktuális nézet frissítése"
				>
					{isRefreshing ? 'Frissítés…' : 'Frissítés'}
				</button>
				<form method="POST" action="?/logout">
					<button type="submit" class="logout-mini" aria-label="Kijelentkezés">Kijelentkezés</button>
				</form>
			</div>
		{/if}
	</div>

	{#if adminFeedbackText}
		<p class={`admin-feedback admin-feedback--${adminFeedbackTone}`}>{adminFeedbackText}</p>
	{/if}

	{#if !data.isConfigured}
		<p class="error">Az admin felülethez állítsd be az ADMIN_PASSWORD környezeti változót.</p>
	{:else if !data.isAdmin}
		<form method="POST" action="?/login" class="card login">
			<h2>Belépés</h2>
			<label>
				Jelszó
				<input type="password" name="password" required />
			</label>
			<button type="submit">Belépés</button>
		</form>
	{:else}
		<dialog id="create-modal">
			<form method="dialog" class="dialog-close-row">
				<button type="submit" class="ghost">✕</button>
			</form>
			<h2>Új meghívó</h2>
			<form method="POST" action="?/createInvite" class="stack" use:enhance={createInviteEnhance}>
				<div class="participants-editor">
					<span class="participants-title">Résztvevők</span>
					{#each createParticipants as participant, index (`create-${index}`)}
						<div class="participant-row">
							<input
								name="participantSalutation"
								maxlength="120"
								placeholder="Megszólítás (pl. Anna)"
								bind:value={participant.salutation}
							/>
							<input
								name="participantFullName"
								maxlength="120"
								placeholder="Teljes név (pl. Kiss Anna)"
								bind:value={participant.fullName}
							/>
							<button
								type="button"
								class="ghost"
								title="Sor törlése"
								aria-label="Sor törlése"
								onclick={() => removeParticipantRow(createParticipants, index)}
							>
								✕
							</button>
						</div>
					{/each}
					<button type="button" class="ghost" onclick={() => addParticipantRow(createParticipants)}
						>+ Résztvevő hozzáadása</button
					>
				</div>
				{#if filledParticipantCount(createParticipants) > 1}
					<label>
						Közös megnevezés
						<input
							name="inviteLabel"
							maxlength="120"
							placeholder="pl. Anna és Béla"
							required
							bind:value={createInviteLabel}
						/>
					</label>
				{:else}
					<input type="hidden" name="inviteLabel" value={createInviteLabel} />
				{/if}
				<button type="submit">Meghívó létrehozása</button>
			</form>
		</dialog>

		{#if isTabLoading && loadingTab === activeTab}
			<section class="card">
				<p class="muted tab-loading-state">Betöltés…</p>
			</section>
		{:else if activeTab === 'invites'}
			<div class="invites-toolbar">
				<button type="button" class="create-invite-button" onclick={openCreateModal}>+ Új meghívó</button>
				<div class="invites-filter-controls">
					<label class="invite-search-field">
						Név keresése
						<input
							type="search"
							placeholder="pl. Anna vagy Anna és Béla"
							bind:value={inviteSearch}
						/>
					</label>
					<label class="invite-sort-field">
						Sorrend
						<select bind:value={inviteSortMode}>
							<option value="love">❤️ szerint (legtöbb elöl)</option>
							<option value="newest">Legújabb elöl</option>
							<option value="latestActivity">Legutolsó aktivitás</option>
						</select>
					</label>
				</div>
			</div>
			<section class="card">
				<table>
					<thead>
						<tr>
							<th>Résztvevők</th>
							<th>Művelet</th>
						</tr>
					</thead>
					<tbody>
						{#if visibleInvites.length === 0}
							<tr>
								<td colspan="2"><p class="muted">Nincs találat a keresésre.</p></td>
							</tr>
						{:else}
							{#each visibleInvites as invite (invite.id)}
							<tr>
								<td>
									<div class="participants">
										{#each invite.participants as participant (participant.id)}
											<div class="participant-line">
												<span>{participant.fullName || participant.salutation || '—'}</span>
												<span class="participant-icons">
													<span
														class="tooltip-anchor tooltip-icon"
														tabindex="0"
														aria-label={`Részvétel: ${attendanceLabel(participant.attendance)}`}
													>
														<span aria-hidden="true">{attendanceIcon(participant.attendance)}</span>
														<span class="custom-tooltip custom-tooltip--compact">
															Részvétel: {attendanceLabel(participant.attendance)}
														</span>
													</span>
													<span
														class="tooltip-anchor tooltip-icon"
														tabindex="0"
														aria-label={`Ottalvás: ${sleepoverLabel(participant.sleepover)}`}
													>
														<span aria-hidden="true">{sleepoverIcon(participant.sleepover)}</span>
														<span class="custom-tooltip custom-tooltip--compact">
															Ottalvás: {sleepoverLabel(participant.sleepover)}
														</span>
													</span>
													{#if participantRoleLabels(participant).length > 0}
														<span class="tooltip-anchor tooltip-icon" tabindex="0" aria-label="Szerepkörös segítségek">
															<span class="activity-icon" aria-hidden="true">🙌</span>
															<span class="custom-tooltip">
																<strong>Szerepkörös segítségek</strong>
																<ul>
																	{#each participantRoleLabels(participant) as roleLabel, index (`role-${participant.id}-${index}`)}
																		<li>{roleLabel}</li>
																	{/each}
																</ul>
															</span>
														</span>
													{/if}
												</span>
											</div>
										{/each}
									</div>
									{#if inviteActivityBadges(invite).length > 0}
										<div class="invite-activity-icons">
											{#each inviteActivityBadges(invite) as badge (badge.key)}
												<span class="tooltip-anchor tooltip-icon" tabindex="0" aria-label={badge.label}>
													<span class="activity-icon" aria-hidden="true">{badge.icon}</span>
													<span class="custom-tooltip">
														<strong>{badge.label}</strong>
														<ul>
															{#each badge.entries as entry, index (`${badge.key}-${index}`)}
																<li>{entry}</li>
															{/each}
														</ul>
													</span>
												</span>
											{/each}
										</div>
									{/if}
								</td>
								<td>
									<div class="actions">
										<button
											type="button"
											title="Szerkesztés"
											aria-label="Szerkesztés"
											onclick={() => openEditModal(invite)}
										>
											✏️
										</button>
										<button
											type="button"
											title="Link másolása"
											aria-label="Link másolása"
											onclick={() => copyInviteLink(invite.slug, invite.accessKey)}
										>
											📋
										</button>
										<a
											class="icon-link"
											href={inviteLink(invite.slug, invite.accessKey)}
											target="_blank"
											rel="noopener noreferrer"
											title="Megnyitás új lapon"
											aria-label="Megnyitás új lapon"
										>
											↗️
										</a>
										<form
											method="POST"
											action="?/deleteInvite"
											use:enhance={adminActionEnhance}
											onsubmit={(event) => {
												if (!confirm('Biztosan törlöd ezt a meghívót? Ez nem visszavonható.')) {
													event.preventDefault();
												}
											}}
										>
											<input type="hidden" name="inviteId" value={invite.id} />
											<button type="submit" class="danger" title="Meghívó törlése" aria-label="Meghívó törlése">
												🗑️
											</button>
										</form>
									</div>
								</td>
							</tr>
							{/each}
						{/if}
					</tbody>
				</table>
			</section>
		{:else if activeTab === 'timeline'}
			<section class="card">
				<h2>Részvétel</h2>
				<div class="timeline-side-sections">
					<div class="timeline-sleepover">
						<h3>Részvétel ({attendanceRangeLabel})</h3>
						<div class="status-counter-grid">
							<span class="status-counter-chip">Igen <strong>{attendanceSummary.yes}</strong></span>
							<span class="status-counter-chip">Talán <strong>{attendanceSummary.maybe}</strong></span>
							<span class="status-counter-chip">Nem <strong>{attendanceSummary.no}</strong></span>
							<span class="status-counter-chip">Nem válaszolt <strong>{attendanceSummary.unknown}</strong></span>
						</div>
						<button type="button" class="ghost" onclick={() => openListModal('attendance-list-modal')}>
							Lista megnyitása
						</button>
					</div>
					<div class="timeline-sleepover">
						<h3>Ottalvás ({sleepoverRangeLabel})</h3>
						<div class="status-counter-grid">
							<span class="status-counter-chip">Igen <strong>{sleepoverSummaryWithUnknown.yes}</strong></span>
							<span class="status-counter-chip">Talán <strong>{sleepoverSummaryWithUnknown.maybe}</strong></span>
							<span class="status-counter-chip">Ha jön <strong>{sleepoverSummaryWithUnknown.ha_jon}</strong></span>
							<span class="status-counter-chip">Nem <strong>{sleepoverSummaryWithUnknown.no}</strong></span>
							<span class="status-counter-chip">Nem válaszolt <strong>{sleepoverSummaryWithUnknown.unknown}</strong></span>
						</div>
						<button type="button" class="ghost" onclick={() => openListModal('sleepover-list-modal')}>
							Lista megnyitása
						</button>
					</div>
					<div class="timeline-sleepover">
						<h3>Szabály-elfogadás</h3>
						{#if rulesNotAcceptedInvites.length > 0}
							<p class="muted timeline-meta">Még nem fogadta el: <strong>{rulesNotAcceptedInvites.length}</strong></p>
							<button type="button" class="ghost" onclick={() => openListModal('rules-list-modal')}>
								Lista megnyitása
							</button>
						{:else}
							<p class="muted timeline-meta">Mindenki elfogadta ✅</p>
						{/if}
					</div>
				</div>
				<p class="muted timeline-legend timeline-legend--spaced">
					<span class="legend-item"><span class="legend-dot legend-dot--certain"></span>Biztos</span>
					<span class="legend-item"><span class="legend-dot legend-dot--maybe"></span>+Talán / hiányos</span>
				</p>
				<div class="timeline-heatmap timeline-heatmap--spaced">
					{#each timelineRows as row (row.hour)}
						<div class="timeline-row">
							<span class="timeline-label">{row.label}</span>
							<div
								class="tooltip-anchor timeline-tooltip-trigger"
								tabindex="0"
								aria-label={`Összes: ${row.certainCount + row.maybeCount} fő, biztos: ${row.certainCount} fő${row.maybeCount > 0 ? `, talán/hiányos: ${row.maybeCount} fő` : ''}`}
							>
								<div class={`timeline-bar ${timelineBarClass(row.certainCount, row.maybeCount)}`}>
									<div
										class="timeline-bar-fill timeline-bar-fill--certain"
										style={`width:${timelineCertainWidth(row.certainCount)};`}
									></div>
									{#if row.maybeCount > 0}
										<div
											class="timeline-bar-fill timeline-bar-fill--maybe"
											style={`left:${timelineMaybeOffset(row.certainCount)};width:${timelineMaybeWidth(row.maybeCount)};`}
										></div>
									{/if}
								</div>
								<span class="custom-tooltip custom-tooltip--compact">
									<strong>Összes:</strong> {row.certainCount + row.maybeCount} fő<br />
									<strong>Biztos:</strong> {row.certainCount} fő
									{#if row.maybeCount > 0}<br /><strong>Talán/hiányos:</strong> {row.maybeCount} fő{/if}
								</span>
							</div>
						</div>
					{/each}
				</div>
				<p class="muted timeline-meta timeline-meta--spaced">
					Hiányos időintervallum (csak egyik végpont ismert): {partialIntervalCount} fő — a grafikonban
					beleszámolva.
				</p>
				<p class="muted timeline-meta">
					Nincs időpont megadva: {noIntervalCount} fő — a grafikonban beleszámolva (a +Talán/hiányos sávba).
				</p>
			</section>
			<dialog
				id="attendance-list-modal"
				class="community-dialog list-community-dialog"
				onclick={(event) => {
					if (event.target === event.currentTarget) closeListDialog(event);
				}}
			>
				<div class="community-dialog-card">
					<div class="community-dialog-head">
						<h5>Részvételi listák</h5>
						<button type="button" class="ghost community-dialog-close" onclick={closeListDialog}>✕</button>
					</div>
					<div class="community-dialog-body">
						<div class="status-tabs" role="tablist" aria-label="Részvételi listák">
							<button type="button" class="status-tab" class:is-active={attendanceListTab === 'yes'} role="tab" aria-selected={attendanceListTab === 'yes'} onclick={() => (attendanceListTab = 'yes')}>Igen ({attendanceSummary.yes})</button>
							<button type="button" class="status-tab" class:is-active={attendanceListTab === 'maybe'} role="tab" aria-selected={attendanceListTab === 'maybe'} onclick={() => (attendanceListTab = 'maybe')}>Talán ({attendanceSummary.maybe})</button>
							<button type="button" class="status-tab" class:is-active={attendanceListTab === 'no'} role="tab" aria-selected={attendanceListTab === 'no'} onclick={() => (attendanceListTab = 'no')}>Nem ({attendanceSummary.no})</button>
							<button type="button" class="status-tab" class:is-active={attendanceListTab === 'unknown'} role="tab" aria-selected={attendanceListTab === 'unknown'} onclick={() => (attendanceListTab = 'unknown')}>Nem válaszolt ({attendanceSummary.unknown})</button>
						</div>
						<div class="community-table-wrap">
							<table class="community-table">
								<thead>
									<tr>
										<th>Név</th>
									</tr>
								</thead>
								<tbody>
									{#if activeAttendanceNames.length > 0}
										{#each activeAttendanceNames as name, index (`attendance-name-${index}`)}
											<tr>
												<td data-label="Név">{name}</td>
											</tr>
										{/each}
									{:else}
										<tr>
											<td data-label="Név">Nincs név ebben a kategóriában.</td>
										</tr>
									{/if}
								</tbody>
							</table>
						</div>
					</div>
				</div>
			</dialog>
			<dialog
				id="sleepover-list-modal"
				class="community-dialog list-community-dialog"
				onclick={(event) => {
					if (event.target === event.currentTarget) closeListDialog(event);
				}}
			>
				<div class="community-dialog-card">
					<div class="community-dialog-head">
						<h5>Ottalvási listák</h5>
						<button type="button" class="ghost community-dialog-close" onclick={closeListDialog}>✕</button>
					</div>
					<div class="community-dialog-body">
						<div class="status-tabs" role="tablist" aria-label="Ottalvási listák">
							<button type="button" class="status-tab" class:is-active={sleepoverListTab === 'yes'} role="tab" aria-selected={sleepoverListTab === 'yes'} onclick={() => (sleepoverListTab = 'yes')}>Igen ({sleepoverSummaryWithUnknown.yes})</button>
							<button type="button" class="status-tab" class:is-active={sleepoverListTab === 'maybe'} role="tab" aria-selected={sleepoverListTab === 'maybe'} onclick={() => (sleepoverListTab = 'maybe')}>Talán ({sleepoverSummaryWithUnknown.maybe})</button>
							<button type="button" class="status-tab" class:is-active={sleepoverListTab === 'ha_jon'} role="tab" aria-selected={sleepoverListTab === 'ha_jon'} onclick={() => (sleepoverListTab = 'ha_jon')}>Ha jön ({sleepoverSummaryWithUnknown.ha_jon})</button>
							<button type="button" class="status-tab" class:is-active={sleepoverListTab === 'no'} role="tab" aria-selected={sleepoverListTab === 'no'} onclick={() => (sleepoverListTab = 'no')}>Nem ({sleepoverSummaryWithUnknown.no})</button>
							<button type="button" class="status-tab" class:is-active={sleepoverListTab === 'unknown'} role="tab" aria-selected={sleepoverListTab === 'unknown'} onclick={() => (sleepoverListTab = 'unknown')}>Nem válaszolt ({sleepoverSummaryWithUnknown.unknown})</button>
						</div>
						<div class="community-table-wrap">
							<table class="community-table">
								<thead>
									<tr>
										<th>Név</th>
									</tr>
								</thead>
								<tbody>
									{#if activeSleepoverNames.length > 0}
										{#each activeSleepoverNames as name, index (`sleepover-name-${index}`)}
											<tr>
												<td data-label="Név">{name}</td>
											</tr>
										{/each}
									{:else}
										<tr>
											<td data-label="Név">Nincs név ebben a kategóriában.</td>
										</tr>
									{/if}
								</tbody>
							</table>
						</div>
					</div>
				</div>
			</dialog>
			<dialog
				id="rules-list-modal"
				class="community-dialog list-community-dialog"
				onclick={(event) => {
					if (event.target === event.currentTarget) closeListDialog(event);
				}}
			>
				<div class="community-dialog-card">
					<div class="community-dialog-head">
						<h5>Szabály-elfogadás</h5>
						<button type="button" class="ghost community-dialog-close" onclick={closeListDialog}>✕</button>
					</div>
					<div class="community-dialog-body">
						<p class="muted">Még nem fogadta el: <strong>{rulesNotAcceptedInvites.length}</strong></p>
						<div class="community-table-wrap">
							<table class="community-table">
								<thead>
									<tr>
										<th>Név</th>
									</tr>
								</thead>
								<tbody>
									{#if rulesNotAcceptedInvites.length > 0}
										{#each rulesNotAcceptedInvites as name, index (`rules-name-${index}`)}
											<tr>
												<td data-label="Név">{name}</td>
											</tr>
										{/each}
									{:else}
										<tr>
											<td data-label="Név">Mindenki elfogadta ✅</td>
										</tr>
									{/if}
								</tbody>
							</table>
						</div>
					</div>
				</div>
			</dialog>
		{:else if activeTab === 'foods'}
			<section class="card food-admin-grid">
				<div class="food-admin-card food-admin-card--wide">
					<h2>Főételek ({contributionRangeLabel(mainDishDetails)})</h2>
					{#if mainDishDetails.length > 0}
						<ul class="contribution-rows">
							{#each mainDishDetails as item (item.id)}
								<li>
									<strong class={`contributor-name ${contributionStatusClass(item.attendance)}`}>
										{item.name}
									</strong>: {item.value}
								</li>
							{/each}
						</ul>
					{:else}
						<p class="muted">Még nincs megadott főétel.</p>
					{/if}
				</div>
				<div class="food-admin-card food-admin-card--wide">
					<h2>Finomságok ({contributionRangeLabel(otherFoodDetails)})</h2>
					{#if otherFoodDetails.length > 0}
						<ul class="contribution-rows">
							{#each otherFoodDetails as item (item.id)}
								<li>
									<strong class={`contributor-name ${contributionStatusClass(item.attendance)}`}>
										{item.name}
									</strong>: {item.value}
								</li>
							{/each}
						</ul>
					{:else}
						<p class="muted">Még nincs megadott finomság.</p>
					{/if}
				</div>
			</section>
		{:else if activeTab === 'activity'}
			<section class="card activity-grid">
				<div class="activity-card">
					<h2>Programok</h2>
					<ul>
						<li>Tevékenységek: <strong>{activityIdeasRange}</strong></li>
						<li>Eszközök, játékok: <strong>{toolsGamesRange}</strong></li>
					</ul>
				</div>
				<div class="activity-card">
					<h2>Segítők</h2>
					<ul>
						{#each organizerHelperSummary as item (item.key)}
							<li>{item.label}: <strong>{item.range}</strong></li>
						{/each}
					</ul>
				</div>
				<div class="activity-card">
					<h2>Filmes részvételek</h2>
					<ul>
						{#each filmHelperSummary as item (item.key)}
							<li>{item.label}: <strong>{item.range}</strong></li>
						{/each}
					</ul>
				</div>
				<div class="activity-card">
					<h2>Extrák</h2>
					<ul>
						<li>🧚 Beöltözöm: <strong>{extrasSummary.beoltozom}</strong></li>
						<li>🤵 Kiöltözöm: <strong>{extrasSummary.kioltozom}</strong></li>
						<li>👙 Felöltözöm: <strong>{extrasSummary.feloltozom}</strong></li>
						<li>❤️ Szeretlek gomb: <strong>{extrasSummary.loveTapCount}</strong></li>
					</ul>
				</div>
				<div class="activity-card activity-card--wide">
					<h2>Ki mivel járul hozzá?</h2>
					{#if hasDetailedActivityData}
						<div class="activity-details-list">
							<div class="activity-detail-item">
								<h3>🎯 Programok / tevékenységek</h3>
								{#if activityProgramDetails.length > 0}
									<ul class="contribution-rows">
										{#each activityProgramDetails as item (item.id)}
											<li>
												<strong class={`contributor-name ${contributionStatusClass(item.attendance)}`}>
													{item.name}
												</strong>: {item.value}
											</li>
										{/each}
									</ul>
								{:else}
									<p class="muted">Nincs még megadott programötlet.</p>
								{/if}
							</div>
							<div class="activity-detail-item">
								<h3>🧩 Eszközök, játékok</h3>
								{#if activityToolsGamesDetails.length > 0}
									<ul class="contribution-rows">
										{#each activityToolsGamesDetails as item (item.id)}
											<li>
												<strong class={`contributor-name ${contributionStatusClass(item.attendance)}`}>
													{item.name}
												</strong>: {item.value}
											</li>
										{/each}
									</ul>
								{:else}
									<p class="muted">Nincs még megadott eszköz vagy játék.</p>
								{/if}
							</div>
							<div class="activity-detail-item">
								<h3>🙌 Szerepkörös segítségek</h3>
								{#if roleCategoryDetails.some((category) => category.roles.some((role) => role.people.length > 0))}
									{#each roleCategoryDetails as category (category.key)}
										<div class="role-category">
											<h4>{category.label}</h4>
											<ul class="contribution-rows">
												{#each category.roles as role (role.key)}
													<li>
														<strong>{role.label}:</strong>
														{#if role.people.length > 0}
															{#each role.people as person, index (`${role.key}-${person.id}`)}
																<span class={`contributor-name ${contributionStatusClass(person.attendance)}`}>
																	{person.name}
																</span>{#if index < role.people.length - 1}<span class="list-separator">,&nbsp;</span>{/if}
															{/each}
														{:else}
															<span class="muted-inline">még nincs jelentkező</span>
														{/if}
													</li>
												{/each}
											</ul>
										</div>
									{/each}
								{:else}
									<p class="muted">Nincs még megadott szerepkörös segítség.</p>
								{/if}
							</div>
						</div>
					{:else}
						<p class="muted">Még nincs részletes aktivitás-megjelölés.</p>
					{/if}
				</div>
			</section>
		{:else}
			<section class="card">
				<div class="changes-header">
					<h2>Aktivitás</h2>
					<label class="changes-window-filter">
						Időszak:
						<select
							value={changeWindow}
							onchange={(event) =>
								selectChangeWindow((event.currentTarget as HTMLSelectElement).value as ChangeWindow)}
						>
							<option value="today">Ma</option>
							<option value="yesterday">Tegnap</option>
							<option value="last7">Elmúlt hét nap</option>
							<option value="older">Régebbi (7 napnál régebbi)</option>
						</select>
					</label>
					<label class="changes-window-filter">
						Összefésülés:
						<select
							value={String(changeMergeMinutes)}
							onchange={(event) => {
								const value = Number((event.currentTarget as HTMLSelectElement).value);
								if (value === 10 || value === 30 || value === 60 || value === 120 || value === 1440) {
									selectChangeMergeMinutes(value);
								}
							}}
						>
							<option value="10">10 perc</option>
							<option value="30">30 perc</option>
							<option value="60">60 perc</option>
							<option value="120">120 perc</option>
							<option value="1440">24 óra</option>
						</select>
					</label>
				</div>
				{#if visibleChangeBatches.length > 0}
					<ul class="change-batches">
						{#each visibleChangeBatches as batch, index (`change-${batch.inviteId}-${index}`)}
							<li class="change-batch-item">
								<p class="change-batch-title"><strong>{batch.inviteName}</strong></p>
								<p class="change-batch-meta">
									🕒 {formatChangeInterval(batch.startedAt, batch.lastModifiedAt)}
								</p>
								{#if batch.results.length > 0}
									<ul class="change-result-list">
										{#each batch.results as result, resultIndex (`change-result-${batch.inviteId}-${index}-${resultIndex}`)}
											<li>
												<strong>{result.label}:</strong>
												{#if typeof result.previousValue === 'string' && formatActivityResultValue(result.label, result.previousValue) !== formatActivityResultValue(result.label, result.value)}
													<span class="change-value-old"
														>{formatActivityResultValue(result.label, result.previousValue)}</span
													>
													<span class="change-value-arrow"> → </span>
													<span class="change-value-new">{formatActivityResultValue(result.label, result.value)}</span>
												{:else}
													{formatActivityResultValue(result.label, result.value)}
												{/if}
											</li>
										{/each}
									</ul>
								{/if}
							</li>
						{/each}
					</ul>
					{#if data.hasMoreChangeBatches}
						<div class="changes-load-more">
							<button type="button" class="ghost" onclick={loadMoreChanges} disabled={isLoadingMoreChanges}>
								{isLoadingMoreChanges ? 'Betöltés…' : 'Több betöltése'}
							</button>
						</div>
					{/if}
				{:else}
					<p class="muted">Még nincs megjeleníthető módosítás.</p>
					{#if data.hasMoreChangeBatches}
						<div class="changes-load-more">
							<button type="button" class="ghost" onclick={loadMoreChanges} disabled={isLoadingMoreChanges}>
								{isLoadingMoreChanges ? 'Betöltés…' : 'Több betöltése'}
							</button>
						</div>
					{/if}
				{/if}
			</section>
		{/if}

		{#each data.invites as invite (invite.id)}
			{@const currentEditParticipants = editParticipants[invite.id] ?? [emptyParticipant()]}
			<dialog id={`edit-modal-${invite.id}`}>
				<form method="dialog" class="dialog-close-row">
					<button type="submit" class="ghost">✕</button>
				</form>
				<h2>Meghívó szerkesztése</h2>
				<p class="link">
					Személyes link:
					<a href={inviteLink(invite.slug, invite.accessKey)}
						>{inviteLink(invite.slug, invite.accessKey)}</a
					>
				</p>
				<div class="actions link-actions">
					<button
						type="button"
						title="Link másolása"
						aria-label="Link másolása"
						onclick={() => copyInviteLink(invite.slug, invite.accessKey)}
					>
						📋
					</button>
					<a
						class="icon-link"
						href={inviteLink(invite.slug, invite.accessKey)}
						target="_blank"
						rel="noopener noreferrer"
						title="Megnyitás új lapon"
						aria-label="Megnyitás új lapon"
					>
						↗️
					</a>
				</div>

				<form method="POST" action="?/saveInvite" class="stack" use:enhance={adminActionEnhance}>
					<input type="hidden" name="inviteId" value={invite.id} />
					<div class="participants-editor">
						<span class="participants-title">Résztvevők</span>
						{#each currentEditParticipants as participant, index (`edit-${invite.id}-${index}`)}
							<div class="participant-row">
								<input type="hidden" name="participantId" value={participant.id ?? ''} />
								<input
									name="participantSalutation"
									maxlength="120"
									placeholder="Megszólítás"
									bind:value={participant.salutation}
								/>
								<input
									name="participantFullName"
									maxlength="120"
									placeholder="Teljes név"
									bind:value={participant.fullName}
								/>
								<button
									type="button"
									class="ghost"
									title="Sor törlése"
									aria-label="Sor törlése"
									onclick={() => removeParticipantRow(currentEditParticipants, index)}
								>
									✕
								</button>
							</div>
						{/each}
						<button type="button" class="ghost" onclick={() => addParticipantRow(currentEditParticipants)}
							>+ Résztvevő hozzáadása</button
						>
					</div>
					{#if filledParticipantCount(currentEditParticipants) > 1}
						<label>
							Közös megnevezés
							<input
								name="inviteLabel"
								maxlength="120"
								placeholder="pl. Anna és Béla"
								required
								bind:value={editInviteLabels[invite.id]}
							/>
						</label>
					{:else}
						<input type="hidden" name="inviteLabel" value={editInviteLabels[invite.id]} />
					{/if}
					<button type="submit">Mentés</button>
				</form>
			</dialog>
		{/each}
	{/if}

	{#if form?.error}
		<p class="error">{form.error}</p>
	{/if}
</main>

<style>
	:global(body.admin-page) {
		background:
			radial-gradient(circle at 8% 10%, #f8d7ff 0%, transparent 35%),
			radial-gradient(circle at 92% 18%, #c9f2ff 0%, transparent 30%),
			linear-gradient(180deg, #fff7fb 0%, #f7fbff 100%);
		font-family: 'Nunito', 'Segoe UI', sans-serif;
	}

	main {
		max-width: 70rem;
		margin: 0 auto;
		padding: 1rem;
	}

	h1 {
		margin-top: 0;
	}

	.admin-topbar {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		margin-bottom: 0.35rem;
		gap: 0.5rem;
	}

	.admin-topbar-left {
		display: flex;
		align-items: flex-start;
		gap: 0.65rem;
		flex-wrap: wrap;
	}

	.admin-topbar-actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.admin-feedback {
		margin: 0 0 0.75rem;
		padding: 0.5rem 0.7rem;
		border-radius: 0.55rem;
		font-size: 0.9rem;
		font-weight: 700;
	}

	.admin-feedback--saving {
		background: #eef2ff;
		color: #4338ca;
		border: 1px solid #c7d2fe;
	}

	.admin-feedback--success {
		background: #ecfdf3;
		color: #166534;
		border: 1px solid #bbf7d0;
	}

	.admin-feedback--error {
		background: #fef2f2;
		color: #991b1b;
		border: 1px solid #fecaca;
	}

	.admin-title {
		margin: 0;
		font-size: 1.15rem;
		font-weight: 700;
	}

	.logout-mini {
		border: 0;
		background: transparent;
		color: #7c7c95;
		font-size: 0.75rem;
		padding: 0.1rem 0.2rem;
		text-decoration: underline;
	}

	.refresh-mini {
		border: 1px solid #d6ccff;
		background: #f5f3ff;
		color: #4c1d95;
		font-size: 0.75rem;
		font-weight: 700;
		padding: 0.22rem 0.55rem;
	}

	.refresh-mini:disabled {
		opacity: 0.6;
		cursor: wait;
	}

	.card {
		border: 1px solid #e8d8ff;
		border-radius: 0.9rem;
		padding: 1rem;
		background: rgb(255 255 255 / 0.88);
		box-shadow: 0 10px 24px rgb(45 91 227 / 0.08);
	}

	.admin-tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 0.55rem;
	}

	.admin-tabs--top {
		margin-bottom: 0;
		display: inline-flex;
		flex-wrap: nowrap;
		gap: 0.25rem;
		padding: 0.2rem;
		border: 1px solid #ddd6fe;
		border-radius: 999px;
		background: #f5f3ff;
		overflow-x: auto;
		max-width: 100%;
		scrollbar-width: thin;
	}

	.admin-tabs--top .admin-tab-pill {
		all: unset;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		background: transparent;
		color: #5b5b7a;
		padding: 0.3rem 0.7rem;
		border-radius: 999px;
		font-size: 0.85rem;
		font-weight: 700;
		line-height: 1.15;
		white-space: nowrap;
	}

	.admin-tabs--top .admin-tab-pill:disabled {
		cursor: wait;
		opacity: 0.8;
	}

	.admin-tabs--top .admin-tab-pill.tab-active {
		background: #7c3aed;
		color: #fff;
		box-shadow: 0 2px 6px rgb(124 58 237 / 0.3);
	}

	.invites-toolbar {
		margin: 0.6rem 0 0.7rem;
		display: grid;
		gap: 0.65rem;
	}

	.invites-filter-controls {
		display: grid;
		gap: 0.65rem;
		grid-template-columns: minmax(16rem, 1fr) minmax(14rem, 18rem);
	}

	.invite-search-field,
	.invite-sort-field {
		display: grid;
		gap: 0.25rem;
		font-size: 0.88rem;
		color: #4a3f77;
	}

	.invite-search-field input,
	.invite-sort-field select {
		padding: 0.45rem 0.6rem;
		border: 1px solid #d6c5ff;
		border-radius: 0.5rem;
		background: #fff;
		color: #3b2f6d;
	}

	.create-invite-button {
		width: fit-content;
		justify-self: start;
		border-color: #b794f4;
		background: linear-gradient(145deg, #f8f2ff, #ede9fe);
		color: #4c1d95;
		font-weight: 700;
		box-shadow: 0 6px 16px rgb(124 58 237 / 0.15);
	}

	.stack {
		display: grid;
		gap: 0.75rem;
	}

	.participants-editor {
		display: grid;
		gap: 0.5rem;
	}

	.participants-title {
		font-weight: 600;
	}

	.participant-row {
		display: grid;
		grid-template-columns: 1fr 1fr auto;
		gap: 0.5rem;
		align-items: center;
	}

	@media (max-width: 700px) {
		.invites-filter-controls {
			grid-template-columns: 1fr;
		}
	}

	.participants {
		display: grid;
		gap: 0.15rem;
	}

	.participant-line {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}

	.participant-icons {
		display: inline-flex;
		gap: 0.25rem;
		font-size: 0.9rem;
	}

	.tooltip-anchor {
		position: relative;
		display: inline-flex;
		align-items: center;
	}

	.tooltip-icon {
		cursor: help;
	}

	.custom-tooltip {
		position: absolute;
		left: 50%;
		bottom: calc(100% + 0.35rem);
		transform: translateX(-50%) translateY(0.25rem);
		background: #1f2937;
		color: #fff;
		border-radius: 0.55rem;
		padding: 0.45rem 0.6rem;
		font-size: 0.76rem;
		line-height: 1.35;
		min-width: 13rem;
		max-width: 20rem;
		box-shadow: 0 10px 24px rgb(15 23 42 / 0.28);
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 0.08s ease,
			transform 0.08s ease;
		z-index: 20;
	}

	.custom-tooltip::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		transform: translateX(-50%);
		border: 0.35rem solid transparent;
		border-top-color: #1f2937;
	}

	.custom-tooltip strong {
		display: inline-block;
		margin-bottom: 0.2rem;
	}

	.custom-tooltip ul {
		margin: 0;
		padding-left: 1rem;
		display: grid;
		gap: 0.18rem;
	}

	.custom-tooltip li {
		overflow-wrap: anywhere;
	}

	.custom-tooltip--compact {
		min-width: 0;
		max-width: 16rem;
	}

	.tooltip-anchor:hover .custom-tooltip,
	.tooltip-anchor:focus-visible .custom-tooltip,
	.tooltip-anchor:focus-within .custom-tooltip {
		opacity: 1;
		transform: translateX(-50%) translateY(0);
	}

	.invite-activity-icons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 0.35rem;
		margin-top: 0.35rem;
	}

	.activity-icon {
		width: 1.3rem;
		height: 1.3rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 999px;
		background: #f8fafc;
		border: 1px solid #e2e8f0;
	}

	.actions {
		display: inline-flex;
		gap: 0.35rem;
		align-items: center;
	}

	.actions form {
		margin: 0;
	}

	table {
		width: 100%;
		border-collapse: collapse;
	}

	th,
	td {
		border-bottom: 1px solid #e9e9ef;
		padding: 0.55rem;
		text-align: left;
		vertical-align: top;
	}

	label {
		display: grid;
		gap: 0.25rem;
	}

	input,
	textarea,
	button {
		font: inherit;
	}

	input,
	textarea {
		padding: 0.5rem;
		border: 1px solid #bbb;
		border-radius: 0.5rem;
	}

	button,
	.icon-link {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.45rem 0.75rem;
		border-radius: 0.5rem;
		border: 1px solid #777;
		background: #f7f7f7;
		cursor: pointer;
		text-decoration: none;
		color: inherit;
	}

	button.ghost {
		background: #fff;
	}

	button.danger {
		border-color: #efc7cf;
		background: linear-gradient(145deg, #fff7f8, #ffeef1);
		color: #8a2f3c;
	}

	button.danger:hover {
		border-color: #dc2626;
		color: #991b1b;
	}

	dialog {
		position: relative;
		width: min(44rem, calc(100vw - 2rem));
		border: 1px solid #ddd;
		border-radius: 0.8rem;
		padding: 1rem;
	}

	dialog::backdrop {
		background: rgb(0 0 0 / 0.35);
	}

	.dialog-close-row {
		position: absolute;
		top: 0.6rem;
		right: 0.6rem;
		margin: 0;
	}

	dialog > h2 {
		margin-top: 0;
	}

	.link {
		word-break: break-all;
		margin-bottom: 0.45rem;
	}

	.link-actions {
		margin: 0 0 0.75rem;
	}

	.error {
		color: #b42318;
		margin-top: 1rem;
	}

	.muted {
		color: #5b5b7a;
		margin: 0.4rem 0 0.8rem;
	}

	.tab-loading-state {
		margin: 0;
		font-weight: 700;
	}

	.timeline-heatmap {
		display: grid;
		gap: 0.45rem;
	}

	.timeline-heatmap--spaced {
		margin-top: 0.35rem;
	}

	.timeline-row {
		display: grid;
		grid-template-columns: 5.2rem minmax(0, 1fr);
		align-items: center;
		gap: 0.65rem;
	}

	.timeline-label {
		font-weight: 600;
	}

	.timeline-bar {
		height: 0.85rem;
		border-radius: 999px;
		background: #ede9fe;
		overflow: hidden;
		position: relative;
	}

	.timeline-bar-fill {
		height: 100%;
		position: absolute;
		top: 0;
	}

	.timeline-bar-fill--certain {
		left: 0;
		border-radius: 999px;
		background: linear-gradient(90deg, #4ade80, #16a34a);
	}

	.timeline-bar-fill--maybe {
		border-radius: 0 999px 999px 0;
		background: linear-gradient(90deg, #fde68a, #f59e0b);
	}

	.timeline-bar.is-empty .timeline-bar-fill {
		width: 0 !important;
	}

	.timeline-tooltip-trigger {
		display: block;
	}

	.timeline-tooltip-trigger .custom-tooltip {
		left: 0;
		top: calc(100% + 0.35rem);
		bottom: auto;
		transform: translateY(-0.25rem);
	}

	.timeline-tooltip-trigger .custom-tooltip::after {
		left: 0.8rem;
		transform: none;
		top: auto;
		bottom: 100%;
		border-color: transparent transparent #1f2937 transparent;
	}

	.timeline-tooltip-trigger:hover .custom-tooltip,
	.timeline-tooltip-trigger:focus-visible .custom-tooltip,
	.timeline-tooltip-trigger:focus-within .custom-tooltip {
		transform: translateY(0);
	}

	.timeline-legend {
		display: flex;
		gap: 1rem;
		align-items: center;
	}

	.timeline-legend--spaced {
		margin-top: 1.4rem;
	}

	.timeline-meta {
		margin: 0.2rem 0 0;
	}

	.timeline-meta--spaced {
		margin-top: 1.25rem;
	}

	.timeline-side-sections {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
		gap: 0.75rem;
	}

	.timeline-sleepover {
		margin-top: 0.9rem;
		padding-top: 0.7rem;
		border-top: 1px solid #e9e9ef;
	}

	.timeline-sleepover h3 {
		margin: 0 0 0.35rem;
		font-size: 0.98rem;
	}

	.status-counter-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0.2rem 0 0.55rem;
	}

	.status-counter-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.22rem 0.55rem;
		border-radius: 999px;
		border: 1px solid #ddd6fe;
		background: #f5f3ff;
		color: #4c1d95;
		font-size: 0.8rem;
		font-weight: 600;
	}

	.timeline-sleepover ul {
		margin: 0;
		padding-left: 1.1rem;
	}

	.timeline-sleepover li {
		margin: 0.18rem 0;
	}

	.status-tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin: 0.3rem 0 0.45rem;
	}

	.status-tab {
		border: 1px solid #ddd6fe;
		border-radius: 999px;
		background: #f5f3ff;
		color: #4c1d95;
		font: inherit;
		font-size: 0.8rem;
		font-weight: 700;
		padding: 0.22rem 0.55rem;
		cursor: pointer;
	}

	.status-tab.is-active {
		background: #7c3aed;
		color: #fff;
		border-color: #7c3aed;
	}

	.status-list-text {
		margin: 0;
		overflow-wrap: anywhere;
	}

	.community-dialog {
		border: none;
		padding: 0;
		background: transparent;
		max-width: none;
		width: 100%;
	}

	.community-dialog[open] {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem;
		box-sizing: border-box;
	}

	.community-dialog::backdrop {
		background: transparent;
	}

	.community-dialog-card {
		width: min(52rem, calc(100vw - 1rem));
		height: min(80vh, 42rem);
		overflow: hidden;
		padding: 0;
		display: flex;
		flex-direction: column;
		box-sizing: border-box;
		border-radius: 0.75rem;
		border: 1px solid #ddd6fe;
		background: #fff;
		box-shadow: 0 16px 36px rgb(15 23 42 / 0.25);
	}

	.community-dialog-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.8rem 0.8rem 0.6rem;
		border-bottom: 1px solid #ede9fe;
		flex-shrink: 0;
	}

	.community-dialog-head h5 {
		margin: 0;
		font-size: 1rem;
		color: #312e81;
	}

	.community-dialog-close {
		flex-shrink: 0;
		line-height: 1;
		padding: 0.2rem 0.45rem;
	}

	.community-dialog-body {
		overflow: auto;
		min-height: 0;
		padding: 0.72rem 0.8rem 0.8rem;
	}

	.community-table-wrap {
		overflow-x: auto;
	}

	.community-table {
		width: 100%;
		border-collapse: collapse;
	}

	.community-table th,
	.community-table td {
		padding: 0.5rem 0.45rem;
		border-bottom: 1px solid #ede9fe;
		text-align: left;
		vertical-align: top;
		overflow-wrap: anywhere;
	}

	.community-table th {
		font-size: 0.85rem;
		color: #5b21b6;
	}

	.inline-details {
		display: inline;
		margin-left: 0.35rem;
	}

	.inline-details summary {
		display: inline;
		cursor: pointer;
		color: #4c1d95;
		text-decoration: underline;
	}

	.inline-details[open] summary {
		margin-right: 0.35rem;
	}

	.legend-item {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}

	.legend-dot {
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 999px;
		display: inline-block;
	}

	.legend-dot--certain {
		background: linear-gradient(90deg, #4ade80, #16a34a);
	}

	.legend-dot--maybe {
		background: linear-gradient(90deg, #fde68a, #f59e0b);
	}

	.activity-grid {
		display: grid;
		gap: 0.8rem;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
	}

	.activity-card {
		border: 1px solid #e8d8ff;
		border-radius: 0.8rem;
		padding: 0.8rem;
		background: #fff;
	}

	.activity-card h2 {
		margin: 0 0 0.4rem;
		font-size: 1.05rem;
	}

	.activity-card ul {
		margin: 0;
		padding-left: 1.1rem;
	}

	.activity-card--wide {
		grid-column: 1 / -1;
	}

	.activity-details-list {
		display: grid;
		gap: 0.65rem;
	}

	.activity-detail-item {
		border: 1px solid #ede9fe;
		border-radius: 0.65rem;
		padding: 0.65rem 0.75rem;
		background: #faf9ff;
	}

	.activity-detail-item h3 {
		margin: 0 0 0.3rem;
		font-size: 0.98rem;
	}

	.activity-detail-item p {
		margin: 0.2rem 0;
	}

	.contribution-rows {
		margin: 0.35rem 0 0;
		padding-left: 1rem;
	}

	.role-category + .role-category {
		margin-top: 0.55rem;
	}

	.role-category h4 {
		margin: 0 0 0.25rem;
		font-size: 0.92rem;
		color: #4c1d95;
	}

	.muted-inline {
		color: #777;
		font-style: italic;
	}

	.contributor-name.is-no {
		text-decoration: line-through;
		color: #6b7280;
	}

	.contributor-name.is-maybe {
		color: #ca8a04;
	}

	.list-separator {
		display: inline;
	}

	.changes-header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.65rem;
		margin-bottom: 0.7rem;
	}

	.changes-header h2 {
		margin: 0;
	}

	.changes-window-filter {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.9rem;
		color: #4a3f77;
	}

	.changes-window-filter select {
		min-width: 10.5rem;
		border: 1px solid #d6c5ff;
		border-radius: 0.55rem;
		padding: 0.35rem 0.5rem;
		background: #fff;
		color: #3b2f6d;
		font: inherit;
	}

	.change-batches {
		margin: 0;
		padding-left: 1.1rem;
		display: grid;
		gap: 0.75rem;
	}

	.change-batch-item {
		border: 1px solid #ede9fe;
		border-radius: 0.65rem;
		padding: 0.6rem 0.7rem;
		background: #faf9ff;
		list-style: none;
	}

	.change-batch-title {
		margin: 0 0 0.2rem;
	}

	.change-batch-meta {
		margin: 0.12rem 0;
	}

	.change-result-list {
		margin: 0.45rem 0 0;
		padding-left: 1.05rem;
		display: grid;
		gap: 0.18rem;
	}

	.change-value-old {
		color: #b91c1c;
	}

	.change-value-new {
		color: #15803d;
	}

	.changes-load-more {
		margin-top: 0.85rem;
	}

	.food-admin-grid {
		display: grid;
		gap: 0.8rem;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
	}

	.food-admin-card {
		border: 1px solid #e8d8ff;
		border-radius: 0.8rem;
		padding: 0.8rem;
		background: #fff;
	}

	.food-admin-card h2 {
		margin: 0 0 0.45rem;
		font-size: 1.05rem;
	}

	.food-admin-card h3 {
		margin: 0.7rem 0 0.35rem;
		font-size: 0.95rem;
		color: #4c1d95;
	}

	.food-admin-card ul {
		margin: 0;
		padding-left: 1.1rem;
	}

	.food-admin-card--wide {
		grid-column: 1 / -1;
	}

	.food-warning-list li + li,
	.food-rules-list li + li {
		margin-top: 0.22rem;
	}

	.food-warning-form {
		margin-top: 0.65rem;
	}

	.food-warning-form textarea {
		width: 100%;
		box-sizing: border-box;
	}

	.food-admin-table-wrap {
		overflow-x: auto;
	}

	.food-admin-table {
		width: 100%;
		border-collapse: collapse;
	}

	.food-admin-table th,
	.food-admin-table td {
		padding: 0.45rem;
		border-bottom: 1px solid #ede9fe;
		text-align: left;
		vertical-align: top;
	}

	.food-admin-table th {
		color: #5b21b6;
		font-size: 0.86rem;
	}

	@media (max-width: 720px) {
		.participant-row {
			grid-template-columns: 1fr;
		}

		.timeline-row {
			grid-template-columns: 4.5rem minmax(18rem, 18rem);
			gap: 0.5rem;
		}

		.community-dialog[open] {
			position: fixed;
			inset: 0;
			display: flex;
			align-items: flex-end;
			justify-content: stretch;
			padding: 0;
			margin: 0;
			max-width: none;
			max-height: none;
		}

		.community-dialog-card {
			position: fixed;
			left: 0;
			right: 0;
			bottom: 0;
			width: 100%;
			max-width: none;
			height: min(88vh, 42rem);
			margin: 0;
			padding: 0;
			border-radius: 1rem 1rem 0 0;
			border-left: none;
			border-right: none;
			border-bottom: none;
			box-shadow: 0 -12px 32px rgb(15 23 42 / 0.22);
		}

		.community-dialog-head {
			padding: 0.65rem 0.75rem 0.35rem;
			border-bottom: none;
		}

		.community-dialog-body {
			padding: 0.2rem 0.75rem max(0.9rem, env(safe-area-inset-bottom));
		}

		.community-dialog[open] .community-dialog-card {
			animation: sheet-slide-up 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
		}

		@media (prefers-reduced-motion: reduce) {
			.community-dialog[open] .community-dialog-card {
				animation: none;
			}
		}
	}

	@keyframes sheet-slide-up {
		from {
			transform: translateY(100%);
		}
		to {
			transform: translateY(0);
		}
	}
</style>
