<svelte:head>
	<title>Meghívó - {inviteHeading}</title>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { onMount, tick } from 'svelte';
	import { slide } from 'svelte/transition';
	import type { PageProps } from './$types';
	import coverVideo from '#lib/assets/cover.mp4';
	import coverPoster from '#lib/assets/cover-poster.jpg';

	const sidePicModules = import.meta.glob('/src/lib/assets/side-pics/*', {
		eager: true,
		import: 'default'
	}) as Record<string, string>;
	function normalizeSidePicToken(value: string) {
		return value
			.trim()
			.toLowerCase()
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '');
	}
	type SidePicAsset = {
		url: string;
		prefix: string;
		explicitPrefix: boolean;
		fileName: string;
		sideTag: string | null;
		alignTag: string | null;
	};
	const sidePicAssets = Object.entries(sidePicModules)
		.filter(([path]) => /\.(avif|webp|png|jpe?g)$/i.test(path))
		.map(([path, url]) => {
			const fileName = path.split('/').pop() ?? '';
			const parts = fileName.split('__').map((part) => part.trim());
			const explicitPrefix = parts.length > 1;
			const prefix = explicitPrefix ? normalizeSidePicToken(parts[0] || 'cover') : 'cover';
			const directives =
				parts.length > 2 ? parts.slice(1, -1).map((part) => normalizeSidePicToken(part)) : [];
			const sideTag =
				directives.find((tag) => tag === 'left' || tag === 'bal' || tag === 'right' || tag === 'jobb') ??
				null;
			const alignTag =
				directives.find(
					(tag) =>
						tag === 'top' ||
						tag === 'teto' ||
						tag === 'center' ||
						tag === 'middle' ||
						tag === 'kozep' ||
						tag === 'bottom' ||
						tag === 'alja'
				) ?? null;
			return { url, prefix, explicitPrefix, fileName, sideTag, alignTag } satisfies SidePicAsset;
		})
		.sort((a, b) => a.fileName.localeCompare(b.fileName));
	const sidePicAssetByUrl = new Map(sidePicAssets.map((asset) => [asset.url, asset]));

	function sidePicNoise(index: number, salt: number) {
		const raw = Math.sin((index + 1) * 127.1 + (salt + 1) * 311.7) * 43758.5453;
		return raw - Math.floor(raw);
	}

	function shuffleSidePics<T>(items: T[]) {
		const next = [...items];
		for (let i = next.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[next[i], next[j]] = [next[j], next[i]];
		}
		return next;
	}

	type SidePicCard = {
		id: string;
		url: string;
		side: 'left' | 'right';
		top: `${string}%`;
		rotate: `${string}deg`;
		width: `${string}rem`;
		nudge: `${string}rem`;
	};

	function buildSidePicCards(urls: string[]): SidePicCard[] {
		return urls.map((url, index, all) => {
			const ratio = all.length <= 1 ? 0.5 : index / (all.length - 1);
			const baseTop = 4 + ratio * 88;
			const top = baseTop + (sidePicNoise(index, 1) - 0.5) * 2.2;
			const rotate = (sidePicNoise(index, 2) - 0.5) * 30;
			const width = 14 + sidePicNoise(index, 3) * 4;
			const nudge = (sidePicNoise(index, 4) - 0.5) * 1.8;
			return {
				id: `${index}-${url}`,
				url,
				side: index % 2 === 0 ? 'left' : 'right',
				top: `${top.toFixed(2)}%`,
				rotate: `${rotate.toFixed(2)}deg`,
				width: `${width.toFixed(2)}rem`,
				nudge: `${nudge.toFixed(2)}rem`
			};
		});
	}
	type PositionedSidePicCard = SidePicCard & { anchorCentered?: boolean };
	type CoverBackdropCard = SidePicCard & {
		xShift: string;
		yShift: string;
		overlap: string;
		brightness: string;
		laneRatio: string;
	};
	type CoverSnowflake = {
		id: string;
		x: string;
		size: string;
		opacity: string;
		duration: string;
		delay: string;
		drift: string;
	};
	let coverBackdropMode = $state<'photos' | 'snow' | 'ambient'>('photos');

	function buildCoverBackdropCards(urls: string[]) {
		const leftIndexes: number[] = [];
		const rightIndexes: number[] = [];
		urls.forEach((_, index) => {
			if (index % 2 === 0) leftIndexes.push(index);
			else rightIndexes.push(index);
		});
		const sideSlot = new Map<number, { side: 'left' | 'right'; slot: number; total: number }>();
		leftIndexes.forEach((itemIndex, slot) => {
			sideSlot.set(itemIndex, { side: 'left', slot, total: leftIndexes.length });
		});
		rightIndexes.forEach((itemIndex, slot) => {
			sideSlot.set(itemIndex, { side: 'right', slot, total: rightIndexes.length });
		});

		return urls.map((url, index) => {
			const slotData = sideSlot.get(index) ?? { side: 'left' as const, slot: 0, total: 1 };
			const cols = Math.max(1, Math.ceil(Math.sqrt(slotData.total)));
			const rows = Math.max(2, Math.ceil(slotData.total / cols) + 1);
			const row = Math.floor(slotData.slot / cols);
			const col = slotData.slot % cols;
			const rowRatio = rows <= 1 ? 0 : row / (rows - 1);
			const colRatio = cols <= 1 ? 0.5 : (col + 0.5) / cols;
			const top = Math.max(0, Math.min(100, rowRatio * 100 + (sidePicNoise(index, 32) - 0.5) * 3.2));
			const rotate = (sidePicNoise(index, 22) - 0.5) * 30;
			const width = 17 + sidePicNoise(index, 23) * 5.2;
			const nudge = (sidePicNoise(index, 24) - 0.5) * 1.6;
			const xShiftBase = slotData.side === 'left' ? -1.2 : 1.2;
			const xShift = xShiftBase + (sidePicNoise(index, 25) - 0.5) * 1.4;
			const yShift = (sidePicNoise(index, 26) - 0.5) * 2.1;
			const overlap = 0.5 + sidePicNoise(index, 28) * 2.4;
			const brightness = 0.66 + sidePicNoise(index, 29) * 0.34;
			const laneRatio = Math.max(0, Math.min(1, colRatio + (sidePicNoise(index, 30) - 0.5) * 0.1));
			return {
				id: `cover-${index}-${url}`,
				url,
				side: slotData.side,
				top: `${top.toFixed(2)}%`,
				rotate: `${rotate.toFixed(2)}deg`,
				width: `${width.toFixed(2)}rem`,
				nudge: `${nudge.toFixed(2)}rem`,
				xShift: `${xShift.toFixed(2)}rem`,
				yShift: `${yShift.toFixed(2)}rem`,
				overlap: `${overlap.toFixed(2)}rem`,
				brightness: brightness.toFixed(2),
				laneRatio: laneRatio.toFixed(3)
			} as const;
		});
	}

	function buildCoverSnowflakes(count: number) {
		return Array.from({ length: count }, (_, index) => {
			const x = sidePicNoise(index, 41) * 100;
			const size = 0.18 + sidePicNoise(index, 42) * 0.5;
			const opacity = 0.28 + sidePicNoise(index, 43) * 0.45;
			const duration = 8.5 + sidePicNoise(index, 44) * 7.5;
			const delay = -sidePicNoise(index, 45) * duration;
			const drift = (sidePicNoise(index, 46) - 0.5) * 2.4;
			return {
				id: `snow-${index}`,
				x: `${x.toFixed(2)}%`,
				size: `${size.toFixed(2)}rem`,
				opacity: opacity.toFixed(2),
				duration: `${duration.toFixed(2)}s`,
				delay: `${delay.toFixed(2)}s`,
				drift: `${drift.toFixed(2)}rem`
			} as const;
		});
	}

	function buildCoverVideoSideCards(urls: string[]) {
		if (urls.length === 0) return [];
		const leftUrl = urls[0];
		const rightUrl = urls[1] ?? urls[0];
		const leftWidth = 19 + sidePicNoise(0, 51) * 5.2;
		const rightWidth = 19 + sidePicNoise(1, 51) * 5.2;
		return [
			{
				id: `cover-side-left-${leftUrl}`,
				url: leftUrl,
				side: 'left',
				top: `${(26 + (sidePicNoise(0, 52) - 0.5) * 4).toFixed(2)}%`,
				rotate: `${((sidePicNoise(0, 53) - 0.5) * 2.5).toFixed(2)}deg`,
				width: `${leftWidth.toFixed(2)}rem`,
				nudge: `${((sidePicNoise(0, 54) - 0.5) * 1.2).toFixed(2)}rem`
			},
			{
				id: `cover-side-right-${rightUrl}`,
				url: rightUrl,
				side: 'right',
				top: `${(62 + (sidePicNoise(1, 52) - 0.5) * 4).toFixed(2)}%`,
				rotate: `${((sidePicNoise(1, 53) - 0.5) * 2.5).toFixed(2)}deg`,
				width: `${rightWidth.toFixed(2)}rem`,
				nudge: `${((sidePicNoise(1, 54) - 0.5) * 1.2).toFixed(2)}rem`
			}
		] as const;
	}

	function sidePicUrlsByPrefix(prefixes: string[], assets: SidePicAsset[]) {
		const normalized = new Set(prefixes.map((prefix) => normalizeSidePicToken(prefix)));
		return assets.filter((asset) => normalized.has(asset.prefix)).map((asset) => asset.url);
	}

	let { data, form }: PageProps = $props();
	const UNKNOWN_ARRIVAL_HOUR = 13;
	const UNKNOWN_DEPARTURE_HOUR = 39;
	const DIALOG_CLOSE_ANIMATION_MS = 180;
	const SHEET_CLOSE_DRAG_PX = 120;
	const SHEET_TOP_SCROLL_EPSILON = 0;
	const START_HOUR = 14;
	const EVENING_HOUR = 16;
	const LATE_EVENING_HOUR = 18;
	const NIGHT_HOUR = 20;
	const LATE_NIGHT_HOUR = 22;
	const MIDNIGHT_HOUR = 24;
	const DAWN_HOUR = 27;
	const MORNING_HOUR = 30;
	const LATE_MORNING_HOUR = 33;
	const NOON_HOUR = 36;
	const END_HOUR = 38;
	const KNOWN_HOURS = [
		...Array.from({ length: MIDNIGHT_HOUR - START_HOUR + 1 }, (_, index) => START_HOUR + index),
		DAWN_HOUR,
		MORNING_HOUR,
		LATE_MORNING_HOUR,
		NOON_HOUR,
		END_HOUR
	] as const;
	const UNKNOWN_ARRIVAL_SLOT = 0;
	const UNKNOWN_DEPARTURE_SLOT = KNOWN_HOURS.length + 1;
	const DEFAULT_ARRIVAL_HOUR = 16;
	const DEFAULT_DEPARTURE_HOUR = 24;
	const FOOD_AUTOSAVE_DELAY_MS = 700;
	const MIN_SAVING_VISIBLE_MS = 550;
	const ROLE_NOTES_TRANSITION_MS = 180;

	const attendanceOptions = [
		{ value: 'igen', label: 'Igen', icon: '✅' },
		{ value: 'talan', label: 'Talán', icon: '🤔' },
		{ value: 'nem', label: 'Nem', icon: '❌' }
	];

	const helpRoles = [
		{
			key: 'kitchen',
			title: 'konyhafőnök',
			icon: '👨‍🍳',
			description: 'Rengeteg különböző ételünk lesz, és Te teljhatalommal fogsz bírni a konyha rendje felett. Álmodban is tudni fogod, hogy hol van a sütőtökpüré, és hogy a koszos villákat a mosogató mellé kell tenni.',
			singleLabel: 'Szeretnék konyhafőnök lenni!'
		},
		{
			key: 'host',
			icon: '🤝',
			title: 'Házigazda',
			description: 'A logisztika és melegszívűség másodszülött félistene: üdvözlöd a vendégeket, segítesz, hogy a csomagok ne lepjék el azokat a helyeket, ahova inkább emberek valók, és segítesz megszervezni a térben való rendezkedéseket.',
			singleLabel: 'Szeretnék házigazda lenni!'
		},
		{
			key: 'contact',
			icon: '📱',
			title: 'Kapcsolattartó',
			description: 'A telefonszámodat aranykeretbe fogja foglalni mindenki, aki eltévedt az utcában, vagy nem tudja, hogy sós vagy sótlan kesudióra van-e nagyobb szükség éppen.',
			singleLabel: 'Szeretnék kapcsolattartó lenni!'
		},
		{
			key: 'decor',
			icon: '🎈',
			title: 'Dekoratőr',
			description: 'Amolyan kreatív létforma vagy, aki a helyszínt használná művészete vásznának.',
			singleLabel: 'Szeretnék segíteni a dekorációval!'
		}
	] as const;
	const filmRoles = [
		{
			key: 'filmCameraEdit',
			icon: '🎥',
			title: 'Videós ember',
			description: 'Operatőr és szerkesztő, akinek köszönhetően lesznek egymást követő filmkockáink.',
			singleLabel: 'Szívesen lennék videós ember!'
		},
		{
			key: 'filmStoryDirect',
			icon: '🎬',
			title: 'Történetes ember',
			description: 'Forgatókönyíró és rendező, aki kellő önállóságot hagyva a szereplőknek keretet ad a nélküle céltalanul bóklászó jeleneteknek.',
			singleLabel: 'Szívesen lennék történetes ember!'
		}
	] as const;
	type ParticipationRole = (typeof helpRoles)[number]['key'] | (typeof filmRoles)[number]['key'];
	type ActivitiesSection = 'activity' | 'toolsGames';
	type DressUpChoice = 'beoltozom' | 'kioltozom' | 'feloltozom';
	type InviteeAttendanceTab = 'igen' | 'talan' | 'nem' | 'unknown';
	type SleepoverInviteeTab = 'igen' | 'talan' | 'ha_jon' | 'nem' | 'unknown';

	// A Segítség szekcióhoz: a bejelentkezett felhasználó és a társai, szerepenként külön jelölőmezőkkel.
	const people = $derived(
		data.user
			? data.user.participants.map((participant) => ({
					key: `p${participant.id}`,
					id: participant.id,
					name: participant.salutation || participant.fullName,
					fullName: participant.fullName,
					attendance: attendanceOverrides[participant.id] ?? participant.attendance,
					arrivalHour:
						participant.arrivalHour && Number.isFinite(Number(participant.arrivalHour))
							? Number(participant.arrivalHour)
							: null,
					departureHour:
						participant.departureHour && Number.isFinite(Number(participant.departureHour))
							? Number(participant.departureHour)
							: null,
					sleepover: participant.sleepover,
					help: {
						kitchen: participant.helpKitchen,
						host: participant.helpHost,
						contact: participant.helpContact,
						decor: participant.helpDecor,
						filmCameraEdit: participant.filmCameraEdit,
						filmStoryDirect: participant.filmStoryDirect
					}
				}))
			: []
	);
	const isSingleInvite = $derived(people.length === 1);
	const soloPerson = $derived(people[0] ?? null);
	const pl = (one: string, many: string) => (isSingleInvite ? one : many);
	const inviteHeading = $derived(
		!data.user
			? 'Meghívott'
			: isSingleInvite
				? (soloPerson?.name ?? 'Meghívott')
				: (data.user.inviteLabel || 'Meghívottak')
	);
	const bringSomeoneText = $derived(pl('Szeretnél hozni valakit? Szólj az ünnepeltnek!', 'Szeretnétek hozni valakit? Szóljatok az ünnepeltnek!'));
	const inviteIntroText = $derived(pl('Szeretettel meghívlak a születésnapomra!', 'Szeretettel meghívlak Titeket a születésnapomra!'));
	const inviteMagicText = $derived(pl('Ez egy varázsmeghívó, amit bármikor szerkeszthetsz.', 'Ez egy varázsmeghívó, amit bármikor szerkeszthettek.'));
	const scheduleHeading = $derived(pl('🗓️ Mettől meddig tervezel maradni?', '🗓️ Mettől meddig terveztek maradni?'));
	const hasAnyNonDeclinedParticipant = $derived(
		people.some((person) => person.attendance !== 'nem')
	);
	const isParticipationDeclinedForAll = $derived(
		people.length > 0 && people.every((person) => person.attendance === 'nem')
	);
	const hasPendingAttendance = $derived(people.some((person) => person.attendance === null));
	const peopleWithPendingAttendance = $derived(people.filter((person) => person.attendance === null));
	const declinedMessage = $derived(pl('❌ Nem jössz', '❌ Nem jöttök'));

	type SaveState = 'idle' | 'saving' | 'saved' | 'error';
	let saveState = $state<SaveState>('idle');
	let saveMessage = $state('');
	let pendingSaves = 0;
	let savingStartedAt = 0;
	let saveStateTimeout: ReturnType<typeof setTimeout> | null = null;
	let foodFormElement = $state<HTMLFormElement | null>(null);
	let activitiesFormElement = $state<HTMLFormElement | null>(null);
	let dressUpFormElement = $state<HTMLFormElement | null>(null);
	let rulesFormElement = $state<HTMLFormElement | null>(null);
	let attendanceRequiredDialogElement = $state<HTMLDialogElement | null>(null);
	let attendanceDialogCardElement = $state<HTMLDivElement | null>(null);
	let attendanceOverrides = $state<Record<number, 'igen' | 'nem' | 'talan'>>({});
	let attendanceDialogOpenedAt = 0;
	let anyDialogOpen = $state(false);
	function syncDialogScrollLock() {
		anyDialogOpen = document.querySelector('dialog[open]') !== null;
	}

	function getDialogScrollBody(target: EventTarget | null): HTMLElement | null {
		if (!(target instanceof Element)) return null;
		const body = target.closest('.community-dialog[open] .community-dialog-body');
		return body instanceof HTMLElement ? body : null;
	}

	function shouldStopChainedScroll(container: HTMLElement, deltaY: number) {
		if (container.scrollHeight <= container.clientHeight) return true;
		const atTop = container.scrollTop <= 0;
		const atBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 1;
		return (deltaY < 0 && atTop) || (deltaY > 0 && atBottom);
	}
	let attendanceDragPointerId: number | null = null;
	let attendanceDragStartY = 0;
	let attendanceDragOffsetY = 0;
	let attendanceDragActive = false;
	let communityDragDialog: HTMLDialogElement | null = null;
	let communityDragCard: HTMLDivElement | null = null;
	let communityDragPointerId: number | null = null;
	let communityDragStartY = 0;
	let communityDragOffsetY = 0;
	let communityDragActive = false;
	let cardPullDialog: HTMLDialogElement | null = null;
	let cardPullCard: HTMLDivElement | null = null;
	let cardPullTouchId: number | null = null;
	let cardPullStartY = 0;
	let cardPullStartX = 0;
	let cardPullOffsetY = 0;
	let cardPullActive = false;
	let cardPullStartedAtTop = false;
	let cardPullStartedFromDragHeader = false;
	const closingDialogs = new WeakSet<HTMLDialogElement>();
	let dialogHistoryActive = false;
	let skipNextDialogPopstate = false;
	let mainDishEditorElement = $state<HTMLElement | null>(null);
	let otherFoodEditorElement = $state<HTMLElement | null>(null);
	let activitiesIdeaEditorElement = $state<HTMLElement | null>(null);
	let activitiesToolsEditorElement = $state<HTMLElement | null>(null);
	let editorViewportObserver: IntersectionObserver | null = null;
	let otherFoodTextareaElement = $state<HTMLTextAreaElement | null>(null);
	let mainDishTextareaElement = $state<HTMLTextAreaElement | null>(null);
	const dirtyForms = new Set<'food' | 'activities' | 'dressUp' | 'rules'>();
	let mainDishValue = $state(data.user?.mainDish ?? '');
	let otherFoodValue = $state(data.user?.otherFood ?? '');
	let activitiesBySection = $state(parseActivitiesBySection(data.user?.activitiesNotes ?? ''));
	const activitiesNotesValue = $derived(serializeActivitiesBySection(activitiesBySection));
	let showMainDishEditor = $state((data.user?.mainDish ?? '').trim().length > 0);
	let coverVideoMuted = $state(true);
	const coverSoundStorageKey = 'coverVideoSound';
	let coverSoundPref = $state<'1' | '0' | null>(null);
	let coverSoundAnswered = $state(false);
	let coverSoundLoaded = $state(false);
	let coverShowPlay = $state(false);
	let coverStarted = $state(false);
	let coverVideoReady = $state(false);
	let shuffledSidePicAssets = $state<SidePicAsset[]>([...sidePicAssets]);
	let sidePicCards = $state(buildSidePicCards(shuffledSidePicAssets.map((asset) => asset.url)));
	let pageMainElement = $state<HTMLElement | null>(null);
	let showSidePics = $state(false);
	let showMobileSidePics = $state(false);
	let sidePicsMediaQuery: MediaQueryList | null = null;
	let coverWrapEl: HTMLDivElement | undefined = $state();
	let coverContentEl: HTMLDivElement | undefined = $state();
	let coverLift = $state(0);
	let coverGone = $state(false);
	let coverPromptScrollY = 0;
	let coverPromptLocked = false;

	function wavePath(amp: number) {
		const center = 20;
		let d = `M0 ${center} Q6 ${center - 2 * amp} 12 ${center}`;
		for (let x = 24; x <= 144; x += 12) d += ` T${x} ${center}`;
		return d;
	}

	const waveLines = [
		{ id: 1, amp: 9, dur: '1.3s', delay: '-0.2s', width: 1.2, opacity: 0.9 },
		{ id: 2, amp: 6, dur: '0.9s', delay: '-0.7s', width: 1, opacity: 0.6 },
		{ id: 3, amp: 4, dur: '1.6s', delay: '-0.4s', width: 1.4, opacity: 0.7 },
		{ id: 4, amp: 8, dur: '1.1s', delay: '-0.9s', width: 0.9, opacity: 0.5 },
		{ id: 5, amp: 5.5, dur: '1.45s', delay: '-0.1s', width: 1.1, opacity: 0.8 },
		{ id: 6, amp: 3, dur: '1s', delay: '-0.6s', width: 0.8, opacity: 0.55 },
		{ id: 7, amp: 7, dur: '1.2s', delay: '-0.3s', width: 0.9, opacity: 0.45 }
	].map((line) => ({ ...line, d: wavePath(line.amp) }));
	let titleLift = $state(0);
	let coverPan = $state(0);
	let coverScale = $state(1);
	let coverTitleEl: HTMLDivElement | undefined = $state();
	let coverLiftRaf = 0;
	let sidePicsLayoutRaf = 0;
	let sidePicLayoutInitialized = false;
	let sidePicSectionSideById = new Map<string, 'left' | 'right'>();
	let sidePicSectionAnchorDeltaById = new Map<string, number>();
	let sidePicFillerPlacementById = new Map<string, { side: 'left' | 'right'; top: number }>();

	function updateCoverLift() {
		if (!coverWrapEl || !coverContentEl) return;
		const contentTop = coverContentEl.getBoundingClientRect().top;
		const wrapRect = coverWrapEl.getBoundingClientRect();
		const wrapHeight = coverWrapEl.offsetHeight;
		const nextCoverLift = Math.max(0, wrapRect.bottom + coverLift - contentTop);
		const nextCoverGone = contentTop <= 0;
		const nextCoverPan = Math.min(nextCoverLift, wrapHeight) * 0.2;
		const nextCoverScale = 1 + (0.35 * Math.min(nextCoverLift, wrapHeight)) / wrapHeight;
		if (Math.abs(coverLift - nextCoverLift) > 0.05) coverLift = nextCoverLift;
		if (coverGone !== nextCoverGone) coverGone = nextCoverGone;
		if (Math.abs(coverPan - nextCoverPan) > 0.05) coverPan = nextCoverPan;
		if (Math.abs(coverScale - nextCoverScale) > 0.0005) coverScale = nextCoverScale;
		if (coverTitleEl) {
			const titleBottom = coverTitleEl.getBoundingClientRect().bottom + titleLift;
			const nextTitleLift = Math.max(0, titleBottom - contentTop);
			if (Math.abs(titleLift - nextTitleLift) > 0.05) titleLift = nextTitleLift;
		}
	}

	function updateSidePicsVisibility() {
		const hasPics = shuffledSidePicAssets.length > 0;
		const isDesktopSidePics = !!sidePicsMediaQuery?.matches;
		showSidePics = hasPics && isDesktopSidePics;
		showMobileSidePics = hasPics && !isDesktopSidePics;
	}

	let coverBackdropCards = $state<CoverBackdropCard[]>([]);
	let coverVideoSideCards = $state<ReturnType<typeof buildCoverVideoSideCards>>([]);
	let coverSnowflakes = $state<CoverSnowflake[]>(buildCoverSnowflakes(64));
	let sectionSideCards = $state<PositionedSidePicCard[]>([]);
	let foodMainCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let foodSweetsCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let activitiesCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let worldCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let helpCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let dressupCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let filmCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let giftCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let rulesCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let sleepoverCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let locationCards = $state<ReturnType<typeof buildSidePicCards>>([]);
	let sidePicsLayoutObserver: ResizeObserver | null = null;

	function rebuildSidePicGroups() {
		const SIDE_MIN_TOP = 6;
		const SIDE_MAX_TOP = 94;
		const ANCHORED_MAX_TOP = 98;
		const FILLER_MAX_TOP = 90;
		const SAME_SIDE_GAP = 6.4;
		type Side = 'left' | 'right';
		type AnchorAlign = 'top' | 'center' | 'bottom';
		type Positioned = { top: number; side: Side };
		const oppositeSide: Record<Side, Side> = { left: 'right', right: 'left' };

		function clampTop(top: number, maxTop = SIDE_MAX_TOP) {
			return Math.max(SIDE_MIN_TOP, Math.min(maxTop, top));
		}

		function sectionAnchorTop(section: string, fallback: number, align: AnchorAlign) {
			if (!pageMainElement) return fallback;
			const anchor = pageMainElement.querySelector<HTMLElement>(`[data-side-anchor="${section}"]`);
			if (!anchor) return fallback;
			const mainHeight = pageMainElement.offsetHeight;
			if (mainHeight <= 0) return fallback;
			let container: HTMLElement | null = anchor;
			let offsetTop = 0;
			while (container && container !== pageMainElement) {
				offsetTop += container.offsetTop;
				container = container.offsetParent as HTMLElement | null;
			}
			const containerHeight = anchor.offsetHeight;
			const anchorPoint =
				align === 'top'
					? offsetTop
					: align === 'bottom'
						? offsetTop + containerHeight
						: offsetTop + containerHeight / 2;
			return clampTop((anchorPoint / mainHeight) * 100, ANCHORED_MAX_TOP);
		}

		function sideFromPositionTag(tag: string | null): Side | null {
			if (!tag) return null;
			if (tag === 'left' || tag === 'bal') return 'left';
			if (tag === 'right' || tag === 'jobb') return 'right';
			return null;
		}

		function anchorAlignFromTag(tag: string | null): AnchorAlign | null {
			if (!tag) return null;
			if (tag === 'top' || tag === 'teto') return 'top';
			if (tag === 'bottom' || tag === 'alja') return 'bottom';
			if (tag === 'center' || tag === 'middle' || tag === 'kozep') return 'center';
			return null;
		}

		function offsetAroundAnchor(index: number, step: number) {
			if (index === 0) return 0;
			const ring = Math.ceil(index / 2);
			return (index % 2 === 1 ? -1 : 1) * ring * step;
		}

		function isTopFree(top: number, side: Side, occupied: Positioned[]) {
			return occupied.every((slot) => slot.side !== side || Math.abs(slot.top - top) >= SAME_SIDE_GAP);
		}

		function findFreeTop(
			desiredTop: number,
			side: Side,
			occupied: Positioned[],
			maxTop = SIDE_MAX_TOP,
			maxDelta = 40
		) {
			const base = clampTop(desiredTop, maxTop);
			if (isTopFree(base, side, occupied)) return base;
			const step = 0.4;
			for (let delta = step; delta <= maxDelta; delta += step) {
				const up = base - delta;
				if (up >= SIDE_MIN_TOP && isTopFree(up, side, occupied)) return up;
				const down = base + delta;
				if (down <= maxTop && isTopFree(down, side, occupied)) return down;
			}
			return base;
		}

		function largestGapTopForSide(occupied: Positioned[], side: Side, minTop: number, maxTop: number) {
			const points = [minTop, ...occupied.filter((slot) => slot.side === side).map((slot) => slot.top), maxTop]
				.sort((a, b) => a - b);
			let bestGap = -1;
			let bestTop = (minTop + maxTop) / 2;
			for (let i = 0; i < points.length - 1; i += 1) {
				const gap = points[i + 1] - points[i];
				if (gap > bestGap) {
					bestGap = gap;
					bestTop = points[i] + gap / 2;
				}
			}
			return { top: bestTop, gap: bestGap };
		}

		const allUrls = shuffledSidePicAssets.map((asset) => asset.url);
		const coverPrefixedUrls = shuffledSidePicAssets
			.filter((asset) => asset.explicitPrefix && asset.prefix === 'cover')
			.map((asset) => asset.url);
		coverBackdropCards = buildCoverBackdropCards(allUrls);
		coverVideoSideCards = buildCoverVideoSideCards(coverPrefixedUrls);
		foodMainCards = buildSidePicCards(sidePicUrlsByPrefix(['food-main', 'foetel'], shuffledSidePicAssets));
		foodSweetsCards = buildSidePicCards(sidePicUrlsByPrefix(['food-sweets', 'finomsag'], shuffledSidePicAssets));
		activitiesCards = buildSidePicCards(sidePicUrlsByPrefix(['activities', 'tevekenyseg'], shuffledSidePicAssets));
		worldCards = buildSidePicCards(sidePicUrlsByPrefix(['world', 'vilag'], shuffledSidePicAssets));
		helpCards = buildSidePicCards(sidePicUrlsByPrefix(['help', 'szervezes'], shuffledSidePicAssets));
		dressupCards = buildSidePicCards(sidePicUrlsByPrefix(['dressup', 'beoltozes'], shuffledSidePicAssets));
		filmCards = buildSidePicCards(sidePicUrlsByPrefix(['film'], shuffledSidePicAssets));
		giftCards = buildSidePicCards(sidePicUrlsByPrefix(['gift', 'ajandek'], shuffledSidePicAssets));
		rulesCards = buildSidePicCards(sidePicUrlsByPrefix(['rules', 'szabaly'], shuffledSidePicAssets));
		sleepoverCards = buildSidePicCards(sidePicUrlsByPrefix(['sleepover', 'ottalvas'], shuffledSidePicAssets));
		locationCards = buildSidePicCards(sidePicUrlsByPrefix(['location', 'helyszin'], shuffledSidePicAssets));
		const categorizedPrefixes = new Set([
			'food-main',
			'foetel',
			'food-sweets',
			'finomsag',
			'activities',
			'tevekenyseg',
			'world',
			'vilag',
			'help',
			'szervezes',
			'dressup',
			'beoltozes',
			'film',
			'gift',
			'ajandek',
			'rules',
			'szabaly',
			'sleepover',
			'ottalvas',
			'location',
			'helyszin'
		]);
		const fillerCards = buildSidePicCards(
			shuffledSidePicAssets
				.filter((asset) => asset.prefix === 'cover' || !categorizedPrefixes.has(asset.prefix))
				.map((asset) => asset.url)
		);
		const categoryBuckets: Array<{
			section: string;
			fallback: number;
			defaultSide: Side;
			cards: SidePicCard[];
		}> = [
			{ section: 'sleepover', fallback: 12, defaultSide: 'left', cards: sleepoverCards },
			{ section: 'location', fallback: 20, defaultSide: 'right', cards: locationCards },
			{ section: 'world', fallback: 30, defaultSide: 'right', cards: worldCards },
			{ section: 'food-main', fallback: 34, defaultSide: 'left', cards: foodMainCards },
			{ section: 'food-sweets', fallback: 44, defaultSide: 'right', cards: foodSweetsCards },
			{ section: 'activities', fallback: 54, defaultSide: 'left', cards: activitiesCards },
			{ section: 'help', fallback: 65, defaultSide: 'right', cards: helpCards },
			{ section: 'dressup', fallback: 75, defaultSide: 'left', cards: dressupCards },
			{ section: 'film', fallback: 85, defaultSide: 'right', cards: filmCards },
			{ section: 'gift', fallback: 92, defaultSide: 'right', cards: giftCards },
			{ section: 'rules', fallback: 92, defaultSide: 'left', cards: rulesCards }
		];

		const occupied: Positioned[] = [];
		const placedSections: PositionedSidePicCard[] = [];

		for (const bucket of categoryBuckets) {
			for (let index = 0; index < bucket.cards.length; index += 1) {
				const card = bucket.cards[index];
				const cardId = `${card.id}-${bucket.section}-${index}`;
				const asset = sidePicAssetByUrl.get(card.url);
				const taggedSide = sideFromPositionTag(asset?.sideTag ?? null);
				const explicitAlign = anchorAlignFromTag(asset?.alignTag ?? null);
				const align = explicitAlign ?? 'center';
				const defaultSide =
					taggedSide ?? (index % 2 === 0 ? bucket.defaultSide : oppositeSide[bucket.defaultSide]);
				const side = sidePicSectionSideById.get(cardId) ?? defaultSide;
				if (!sidePicSectionSideById.has(cardId)) sidePicSectionSideById.set(cardId, side);
				const anchorTop = sectionAnchorTop(bucket.section, bucket.fallback, align);
				const baseDesiredTop = clampTop(
					explicitAlign ? anchorTop : anchorTop + offsetAroundAnchor(index, 4.8)
				);
				const cachedDelta = sidePicSectionAnchorDeltaById.get(cardId);
				const top =
					sidePicLayoutInitialized && cachedDelta !== undefined
						? clampTop(anchorTop + cachedDelta, ANCHORED_MAX_TOP)
						: findFreeTop(baseDesiredTop, side, occupied, ANCHORED_MAX_TOP, explicitAlign ? 0 : 14);
				if (!sidePicLayoutInitialized) {
					sidePicSectionAnchorDeltaById.set(cardId, top - anchorTop);
				}
				occupied.push({ top, side });
				placedSections.push({
					...card,
					id: cardId,
					top: `${top.toFixed(2)}%`,
					side,
					anchorCentered: true
				});
			}
		}

		const placedFillers: PositionedSidePicCard[] = [];
		for (let index = 0; index < fillerCards.length; index += 1) {
			const card = fillerCards[index];
			const cardId = `${card.id}-filler-${index}`;
			const cachedPlacement = sidePicFillerPlacementById.get(cardId);
			let side: Side;
			let top: number;
			if (sidePicLayoutInitialized && cachedPlacement) {
				side = cachedPlacement.side;
				top = clampTop(cachedPlacement.top, FILLER_MAX_TOP);
			} else {
				const leftGap = largestGapTopForSide(occupied, 'left', SIDE_MIN_TOP, FILLER_MAX_TOP);
				const rightGap = largestGapTopForSide(occupied, 'right', SIDE_MIN_TOP, FILLER_MAX_TOP);
				side = leftGap.gap >= rightGap.gap ? 'left' : 'right';
				const desiredTop = side === 'left' ? leftGap.top : rightGap.top;
				top = findFreeTop(desiredTop, side, occupied, FILLER_MAX_TOP, 50);
				sidePicFillerPlacementById.set(cardId, { side, top });
			}
			occupied.push({ top, side });
			placedFillers.push({
				...card,
				id: cardId,
				top: `${top.toFixed(2)}%`,
				side,
				anchorCentered: false
			});
		}

		sectionSideCards = [...placedSections, ...placedFillers];
		sidePicLayoutInitialized = true;
	}

	function scheduleSidePicsLayoutUpdate() {
		if (sidePicsLayoutRaf) return;
		sidePicsLayoutRaf = window.requestAnimationFrame(() => {
			sidePicsLayoutRaf = 0;
			rebuildSidePicGroups();
		});
	}

	function scheduleCoverLiftUpdate() {
		if (coverLiftRaf) return;
		coverLiftRaf = window.requestAnimationFrame(() => {
			coverLiftRaf = 0;
			updateCoverLift();
		});
	}
	let coverVideoEl: HTMLVideoElement | undefined = $state();

	async function playCoverVideo() {
		if (!coverVideoEl) return;
		try {
			await coverVideoEl.play();
		} catch {
			if (!coverVideoEl.muted) {
				coverVideoMuted = true;
				await coverVideoEl.play().catch(() => {});
			}
		}
	}

	function setCoverSound(on: boolean) {
		coverSoundPref = on ? '1' : '0';
		localStorage.setItem(coverSoundStorageKey, coverSoundPref);
		coverSoundAnswered = true;
		coverVideoMuted = !on;
		void playCoverVideo();
	}

	function chooseCoverSound(on: boolean) {
		setCoverSound(on);
		window.scrollTo(0, 0);
	}

	function portalToBody(node: HTMLElement) {
		document.body.appendChild(node);
		return {
			destroy() {
				node.remove();
			}
		};
	}

	function preventOverlayScroll(event: Event) {
		event.preventDefault();
	}
	let showOtherFoodEditor = $state((data.user?.otherFood ?? '').trim().length > 0);
	let showActivitiesIdeaEditor = $state(activitiesBySection.activity.trim().length > 0);
	let showActivitiesToolsEditor = $state(activitiesBySection.toolsGames.trim().length > 0);
	const foodSectionComplete = $derived(mainDishValue.trim().length > 0 || otherFoodValue.trim().length > 0);
	const activitiesSectionComplete = $derived(activitiesNotesValue.trim().length > 0);
	const organizingRolesComplete = $derived(
		people.some(
			(person) =>
				person.attendance !== 'nem' && (person.help.kitchen || person.help.host || person.help.contact || person.help.decor)
		)
	);
	const filmRolesComplete = $derived(
		people.some((person) => person.attendance !== 'nem' && (person.help.filmCameraEdit || person.help.filmStoryDirect))
	);
	let rulesAccepted = $state(data.user?.rulesAccepted ?? false);
	const rulesStorageKey = data.user ? `rulesAccepted:${data.user.accessKey}` : 'rulesAccepted:guest';
	let dressUpChoices = $state(parseDressUpChoices(data.user?.dressUpChoices ?? ''));
	const dressUpStorageKey = data.user ? `dressUpAccepted:${data.user.accessKey}` : 'dressUpAccepted:guest';
	const dressUpChoicesValue = $derived(serializeDressUpChoices(dressUpChoices));
	const dressUpCountDisplay = $derived({
		beoltozom: data.dressUpCounts.beoltozom + (dressUpChoices.beoltozom ? 1 : 0),
		kioltozom: data.dressUpCounts.kioltozom + (dressUpChoices.kioltozom ? 1 : 0),
		feloltozom: data.dressUpCounts.feloltozom + (dressUpChoices.feloltozom ? 1 : 0)
	});
	let loveTapCount = $state(data.loveTapTotal ?? 0);
	let loveTapBurstPhase = $state<'a' | 'b' | null>(null);
	const dressUpSectionComplete = $derived(
		dressUpChoices.beoltozom || dressUpChoices.kioltozom || dressUpChoices.feloltozom
	);
	let locationInfoTab = $state<'place' | 'travel' | null>(null);
	let locationPanelTab = $state<'place' | 'travel'>('place');
	let locationPanelEl: HTMLDivElement | undefined;
	let locationPanelInner: HTMLDivElement | undefined;

	function toggleLocationTab(tab: 'place' | 'travel') {
		if (locationInfoTab === tab) {
			locationInfoTab = null;
			return;
		}
		if (locationInfoTab !== null) {
			void switchLocationTab(tab);
			return;
		}
		locationInfoTab = tab;
		locationPanelTab = tab;
	}

	async function switchLocationTab(tab: 'place' | 'travel') {
		const panel = locationPanelEl;
		const inner = locationPanelInner;
		const fromHeight = panel?.getBoundingClientRect().height ?? 0;
		locationInfoTab = tab;
		locationPanelTab = tab;
		await tick();
		if (!panel || !inner || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		panel.animate([{ height: `${fromHeight}px` }, { height: `${inner.scrollHeight}px` }], {
			duration: 240,
			easing: 'ease'
		});
	}
	let inviteesTab = $state<InviteeAttendanceTab>('igen');
	let sleepoverInviteesTab = $state<SleepoverInviteeTab>('igen');
	const foodInputTimers = new Map<string, ReturnType<typeof setTimeout>>();

	function emptyActivitiesBySection() {
		return {
			activity: '',
			toolsGames: ''
		} satisfies Record<ActivitiesSection, string>;
	}

	function parseDressUpChoices(raw: string): Record<DressUpChoice, boolean> {
		const trimmed = raw.trim();
		if (!trimmed) return { beoltozom: false, kioltozom: false, feloltozom: false };
		if (/^[01]{3}$/.test(trimmed)) {
			return {
				beoltozom: trimmed[0] === '1',
				kioltozom: trimmed[1] === '1',
				feloltozom: trimmed[2] === '1'
			};
		}
		if (trimmed === '1') {
			return { beoltozom: true, kioltozom: false, feloltozom: false };
		}
		return { beoltozom: false, kioltozom: false, feloltozom: false };
	}

	function serializeDressUpChoices(choices: Record<DressUpChoice, boolean>): string {
		return `${choices.beoltozom ? '1' : '0'}${choices.kioltozom ? '1' : '0'}${choices.feloltozom ? '1' : '0'}`;
	}

	function parseActivitiesBySection(raw: string): Record<ActivitiesSection, string> {
		const result = emptyActivitiesBySection();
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

	function serializeActivitiesBySection(values: Record<ActivitiesSection, string>): string {
		const lines: string[] = [];
		const activity = values.activity.trim();
		const toolsGames = values.toolsGames.trim();
		if (activity) lines.push(`Tevékenység: ${activity}`);
		if (toolsGames) lines.push(`Eszközök, játékok: ${toolsGames}`);
		return lines.join('\n');
	}

	const communityActivitiesBySection = $derived(
		data.communityNotes.activitiesNotes.map((note) => ({
			authors: note.authors,
			sections: parseActivitiesBySection(note.text)
		}))
	);

	const communityActivityNotes = $derived(
		communityActivitiesBySection
			.map((note) => ({ authors: note.authors, text: note.sections.activity.trim() }))
			.filter((note) => note.text.length > 0)
	);

	const communityToolsGamesNotes = $derived(
		communityActivitiesBySection
			.map((note) => ({ authors: note.authors, text: note.sections.toolsGames.trim() }))
			.filter((note) => note.text.length > 0)
	);

	type CommunityAuthorsNote = { authors: Array<{ attendance: 'igen' | 'talan' | null }> };

	function communityCertainCount(notes: CommunityAuthorsNote[]) {
		return notes.filter((note) => note.authors.some((author) => author.attendance === 'igen')).length;
	}

	function communityMaybeCount(notes: CommunityAuthorsNote[]) {
		return notes.filter(
			(note) =>
				!note.authors.some((author) => author.attendance === 'igen') &&
				note.authors.some((author) => author.attendance === 'talan')
		).length;
	}

	function intervalLabel(certainCount: number, maybeCount: number) {
		const upperBound = certainCount + maybeCount;
		return upperBound === certainCount ? `${certainCount}` : `${certainCount}-${upperBound}`;
	}

	const mainDishCommunityRangeLabel = $derived(
		intervalLabel(
			communityCertainCount(data.communityNotes.mainDish),
			communityMaybeCount(data.communityNotes.mainDish)
		)
	);
	const otherFoodCommunityRangeLabel = $derived(
		intervalLabel(
			communityCertainCount(data.communityNotes.otherFood),
			communityMaybeCount(data.communityNotes.otherFood)
		)
	);
	const activitiesCommunityRangeLabel = $derived(
		intervalLabel(communityCertainCount(communityActivityNotes), communityMaybeCount(communityActivityNotes))
	);
	const toolsGamesCommunityRangeLabel = $derived(
		intervalLabel(
			communityCertainCount(communityToolsGamesNotes),
			communityMaybeCount(communityToolsGamesNotes)
		)
	);

	function clearSaveMessageLater() {
		if (saveStateTimeout) clearTimeout(saveStateTimeout);
		saveStateTimeout = setTimeout(() => {
			if (pendingSaves === 0 && saveState !== 'error') {
				saveState = 'idle';
				saveMessage = '';
			}
		}, 1800);
	}

	type FocusedFieldSnapshot = {
		element: HTMLTextAreaElement | HTMLInputElement;
		form: HTMLFormElement | null;
		name: string;
		start: number | null;
		end: number | null;
	};

	function isTextEntryField(element: HTMLTextAreaElement | HTMLInputElement): boolean {
		if (element instanceof HTMLTextAreaElement) return true;
		return ['text', 'search', 'url', 'tel', 'password', 'email', 'number'].includes(element.type);
	}

	function captureFocusedFieldSnapshot(): FocusedFieldSnapshot | null {
		const active = document.activeElement;
		if (!(active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement)) return null;
		if (!isTextEntryField(active)) return null;
		return {
			element: active,
			form: active.form,
			name: active.name,
			start: active.selectionStart,
			end: active.selectionEnd
		};
	}

	function canSetSelectionRange(element: HTMLTextAreaElement | HTMLInputElement): boolean {
		if (element instanceof HTMLTextAreaElement) return true;
		return ['text', 'search', 'url', 'tel', 'password'].includes(element.type);
	}

	function restoreFocusedField(snapshot: FocusedFieldSnapshot | null) {
		if (!snapshot) return;
		const active = document.activeElement;
		if (active && active !== document.body && active !== document.documentElement) return;

		let nextTarget: HTMLTextAreaElement | HTMLInputElement | null = snapshot.element.isConnected
			? snapshot.element
			: null;

		if (!nextTarget && snapshot.name) {
			const escapedName = CSS.escape(snapshot.name);
			const selector = `textarea[name="${escapedName}"],input[name="${escapedName}"]`;
			const inForm = snapshot.form?.querySelector(selector);
			if (inForm instanceof HTMLTextAreaElement || inForm instanceof HTMLInputElement) {
				nextTarget = inForm;
			}
		}

		if (!nextTarget) return;
		nextTarget.focus({ preventScroll: true });
		if (!canSetSelectionRange(nextTarget)) return;
		if (snapshot.start === null || snapshot.end === null) return;
		nextTarget.setSelectionRange(snapshot.start, snapshot.end);
	}

	// Az autosave űrlapoknál a beírt érték megmarad (nem reseteli az enhance), plusz globális státusz.
	const autosaveEnhance: SubmitFunction = ({ formElement }) => {
		if (pendingSaves === 0) {
			savingStartedAt = Date.now();
		}
		pendingSaves += 1;
		saveState = 'saving';
		saveMessage = 'Mentés';
		return async ({ update, result }) => {
			const focusedField = captureFocusedFieldSnapshot();
			if (focusedField) {
				restoreFocusedField(focusedField);
			} else {
				await update({ reset: false });
				restoreFocusedField(focusedField);
			}
			pendingSaves = Math.max(0, pendingSaves - 1);

			if (result.type === 'failure' || result.type === 'error') {
				saveState = 'error';
				saveMessage = 'Sikertelen mentés.';
				return;
			}
			if (formElement === foodFormElement) {
				dirtyForms.delete('food');
			} else if (formElement === activitiesFormElement) {
				dirtyForms.delete('activities');
			} else if (formElement === dressUpFormElement) {
				dirtyForms.delete('dressUp');
			} else if (formElement === rulesFormElement) {
				dirtyForms.delete('rules');
			}
			if (pendingSaves === 0) {
				const elapsed = Date.now() - savingStartedAt;
				if (elapsed < MIN_SAVING_VISIBLE_MS) {
					await new Promise((resolve) => setTimeout(resolve, MIN_SAVING_VISIBLE_MS - elapsed));
				}
				saveState = 'saved';
				saveMessage = 'Mentve';
				clearSaveMessageLater();
			}
		};
	};

	const loveTapEnhance: SubmitFunction = () => {
		loveTapBurstPhase = loveTapBurstPhase === 'a' ? 'b' : 'a';
		return async ({ result }) => {
			if (result.type === 'success') {
				const resultData = result.data;
				if (typeof resultData === 'object' && resultData !== null) {
					const nextLoveTapCount = (resultData as Record<string, unknown>).loveTapCount;
					if (typeof nextLoveTapCount === 'number') {
						loveTapCount = nextLoveTapCount;
						return;
					}
				}
			}
			saveState = 'error';
			saveMessage = 'Sikertelen mentés.';
		};
	};

	function submitOnChange(event: Event) {
		(event.currentTarget as HTMLFormElement).requestSubmit();
	}

	function submitDebounced(formKey: 'food' | 'activities', fieldName: string) {
		dirtyForms.add(formKey);
		const timerKey = `${formKey}:${fieldName}`;
		const existing = foodInputTimers.get(timerKey);
		if (existing) clearTimeout(existing);

		const timer = setTimeout(() => {
			foodInputTimers.delete(timerKey);
			(formKey === 'food' ? foodFormElement : activitiesFormElement)?.requestSubmit();
		}, FOOD_AUTOSAVE_DELAY_MS);
		foodInputTimers.set(timerKey, timer);
	}

	function updateActivitiesSection(section: ActivitiesSection, value: string) {
		activitiesBySection = {
			...activitiesBySection,
			[section]: value
		};
		submitDebounced('activities', section);
	}

	function handleEditorViewportChange(entries: IntersectionObserverEntry[]) {
		for (const entry of entries) {
			if (entry.isIntersecting) continue;
			const target = entry.target as HTMLElement;
			const active = document.activeElement;
			if (active && target.contains(active)) continue;

			if (target === mainDishEditorElement) {
				if (mainDishValue.trim().length === 0) {
					showMainDishEditor = false;
				}
				continue;
			}
			if (target === otherFoodEditorElement) {
				if (otherFoodValue.trim().length === 0) {
					showOtherFoodEditor = false;
				}
				continue;
			}
			if (target === activitiesIdeaEditorElement) {
				if (activitiesBySection.activity.trim().length === 0) {
					showActivitiesIdeaEditor = false;
				}
				continue;
			}
			if (target === activitiesToolsEditorElement && activitiesBySection.toolsGames.trim().length === 0) {
				showActivitiesToolsEditor = false;
			}
		}
	}

	$effect(() => {
		if (!editorViewportObserver || !mainDishEditorElement) return;
		const element = mainDishEditorElement;
		editorViewportObserver.observe(element);
		return () => editorViewportObserver?.unobserve(element);
	});

	$effect(() => {
		if (!editorViewportObserver || !otherFoodEditorElement) return;
		const element = otherFoodEditorElement;
		editorViewportObserver.observe(element);
		return () => editorViewportObserver?.unobserve(element);
	});

	$effect(() => {
		if (!editorViewportObserver || !activitiesIdeaEditorElement) return;
		const element = activitiesIdeaEditorElement;
		editorViewportObserver.observe(element);
		return () => editorViewportObserver?.unobserve(element);
	});

	$effect(() => {
		if (!editorViewportObserver || !activitiesToolsEditorElement) return;
		const element = activitiesToolsEditorElement;
		editorViewportObserver.observe(element);
		return () => editorViewportObserver?.unobserve(element);
	});

	function flushFoodSaveKeepalive() {
		const forms: Array<{ key: 'food' | 'activities' | 'dressUp' | 'rules'; form: HTMLFormElement | null }> = [
			{ key: 'food', form: foodFormElement },
			{ key: 'activities', form: activitiesFormElement },
			{ key: 'dressUp', form: dressUpFormElement },
			{ key: 'rules', form: rulesFormElement }
		];
		for (const { key, form } of forms) {
			if (!dirtyForms.has(key) || !form) continue;
			const action = form.getAttribute('action') ?? '';
			const actionUrl = new URL(action, window.location.href);
			void fetch(actionUrl, {
				method: 'POST',
				body: new FormData(form),
				keepalive: true
			});
		}
	}

	function toggleRulesAccepted() {
		if (isParticipationDeclinedForAll) return;
		rulesAccepted = !rulesAccepted;
		localStorage.setItem(rulesStorageKey, rulesAccepted ? '1' : '0');
		dirtyForms.add('rules');
		void tick().then(() => rulesFormElement?.requestSubmit());
	}

	function toggleDressUpChoice(choice: DressUpChoice) {
		if (isParticipationDeclinedForAll) return;
		const nextChoices = {
			...dressUpChoices,
			[choice]: !dressUpChoices[choice]
		};
		dressUpChoices = nextChoices;
		const serialized = serializeDressUpChoices(nextChoices);
		localStorage.setItem(dressUpStorageKey, serialized);
		dirtyForms.add('dressUp');
		void tick().then(() => dressUpFormElement?.requestSubmit());
	}

	function openCommunityDialog(id: string) {
		const dialog = document.getElementById(id) as HTMLDialogElement | null;
		if (!dialog) return;
		dialog.classList.remove('is-closing');
		if (!dialogHistoryActive) {
			window.history.pushState({ ...(window.history.state ?? {}), __dialogLayer: true }, '', window.location.href);
			dialogHistoryActive = true;
		}
		dialog.showModal();
		syncDialogScrollLock();
		window.requestAnimationFrame(() => {
			const body = dialog.querySelector('.community-dialog-body') as HTMLElement | null;
			body?.scrollTo({ top: 0, left: 0 });
		});
	}

	function closeDialogWithAnimation(dialog: HTMLDialogElement | null, fromPopstate = false) {
		if (!dialog || !dialog.open || closingDialogs.has(dialog)) return;
		if (dialog === cardPullDialog) {
			cardPullDialog = null;
			cardPullCard = null;
			cardPullTouchId = null;
			cardPullStartY = 0;
			cardPullOffsetY = 0;
			cardPullActive = false;
			cardPullStartedAtTop = false;
			cardPullStartedFromDragHeader = false;
		}
		closingDialogs.add(dialog);
		dialog.classList.add('is-closing');
		window.setTimeout(() => {
			dialog.classList.remove('is-closing');
			if (dialog.open) dialog.close();
			closingDialogs.delete(dialog);
			syncDialogScrollLock();
			const hasOpenDialogs = document.querySelectorAll('dialog[open]').length > 0;
			if (!hasOpenDialogs) {
				if (dialogHistoryActive) {
					if (fromPopstate) {
						dialogHistoryActive = false;
					} else {
						skipNextDialogPopstate = true;
						window.history.back();
					}
				}
			}
		}, DIALOG_CLOSE_ANIMATION_MS);
	}

	function closeCommunityDialog(event: Event) {
		const target = event.currentTarget as HTMLElement;
		const dialog =
			target instanceof HTMLDialogElement
				? target
				: (target.closest('dialog') as HTMLDialogElement | null);
		closeDialogWithAnimation(dialog);
	}

	function openAttendanceRequiredDialog() {
		if (!attendanceRequiredDialogElement || attendanceRequiredDialogElement.open) return;
		attendanceRequiredDialogElement.classList.remove('is-closing', 'is-dragging');
		attendanceDialogCardElement?.style.setProperty('--sheet-drag-offset', '0px');
		attendanceDialogOpenedAt = Date.now();
		if (!dialogHistoryActive) {
			window.history.pushState({ ...(window.history.state ?? {}), __dialogLayer: true }, '', window.location.href);
			dialogHistoryActive = true;
		}
		attendanceRequiredDialogElement.showModal();
		syncDialogScrollLock();
		window.requestAnimationFrame(() => {
			const body = attendanceRequiredDialogElement?.querySelector('.community-dialog-body') as HTMLElement | null;
			body?.scrollTo({ top: 0, left: 0 });
		});
	}

	function closeAttendanceRequiredDialog(fromPopstate = false) {
		attendanceDragActive = false;
		attendanceDragPointerId = null;
		attendanceDragStartY = 0;
		attendanceDragOffsetY = 0;
		attendanceRequiredDialogElement?.classList.remove('is-dragging');
		attendanceDialogCardElement?.style.setProperty('--sheet-drag-offset', '0px');
		closeDialogWithAnimation(attendanceRequiredDialogElement, fromPopstate);
	}

	function setLocalAttendance(participantId: number, attendance: string) {
		if (attendance !== 'igen' && attendance !== 'nem' && attendance !== 'talan') return;
		attendanceOverrides = { ...attendanceOverrides, [participantId]: attendance };
	}

	function restoreScheduleSlider(target: HTMLInputElement) {
		if (target.type !== 'range') return;
		const participantId = Number(
			target.closest('form')?.querySelector<HTMLInputElement>('input[name="participantId"]')?.value
		);
		const draft = scheduleDrafts[participantId];
		if (!draft) return;
		target.value = String(target.name === 'arrivalSlot' ? draft.arrival : draft.departure);
	}

	function handleGuardedEditAttempt(event: Event) {
		if (!hasPendingAttendance) return;
		// Touch pointerdown fires when a scroll starts too; a tap is caught by click/focusin instead.
		if (event.type === 'pointerdown' && (event as PointerEvent).pointerType === 'touch') return;
		const target = event.target;
		if (!(target instanceof Element)) return;
		if (!target.closest('[data-attendance-guard]')) return;
		if (!target.closest('input, textarea, select, button, [role="button"], [contenteditable="true"]')) return;
		event.preventDefault();
		event.stopPropagation();
		if (target instanceof HTMLInputElement) {
			restoreScheduleSlider(target);
		}
		if (target instanceof HTMLElement) {
			target.blur();
		}
		openAttendanceRequiredDialog();
	}

	function startAttendanceDrag(event: PointerEvent) {
		if (window.matchMedia('(min-width: 701px)').matches) return;
		if (event.target instanceof Element && event.target.closest('.community-dialog-close')) return;
		if (!attendanceRequiredDialogElement?.open) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		attendanceDragPointerId = event.pointerId;
		attendanceDragStartY = event.clientY;
		attendanceDragOffsetY = 0;
		attendanceDragActive = true;
		attendanceRequiredDialogElement.classList.add('is-dragging');
		attendanceDialogCardElement?.style.setProperty('--sheet-drag-offset', '0px');
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}

	function moveAttendanceDrag(event: PointerEvent) {
		if (!attendanceDragActive || event.pointerId !== attendanceDragPointerId) return;
		event.preventDefault();
		attendanceDragOffsetY = Math.max(0, event.clientY - attendanceDragStartY);
		attendanceDialogCardElement?.style.setProperty('--sheet-drag-offset', `${attendanceDragOffsetY}px`);
	}

	function endAttendanceDrag(event: PointerEvent) {
		if (!attendanceDragActive || event.pointerId !== attendanceDragPointerId) return;
		const shouldClose = attendanceDragOffsetY > SHEET_CLOSE_DRAG_PX;
		attendanceDragActive = false;
		attendanceDragPointerId = null;
		attendanceDragStartY = 0;
		attendanceDragOffsetY = 0;
		attendanceRequiredDialogElement?.classList.remove('is-dragging');
		attendanceDialogCardElement?.style.setProperty('--sheet-drag-offset', '0px');
		if (shouldClose) {
			closeAttendanceRequiredDialog();
		}
	}

	function onAttendanceDialogClick(event: MouseEvent) {
		if (Date.now() - attendanceDialogOpenedAt < 220) return;
		if (event.target === event.currentTarget) closeAttendanceRequiredDialog();
	}

	function isCommunitySheetAtTop(card: HTMLDivElement | null) {
		const scrollable = card?.querySelector('.community-dialog-body') as HTMLElement | null;
		return !scrollable || scrollable.scrollTop <= SHEET_TOP_SCROLL_EPSILON;
	}

	function startCommunityDrag(event: PointerEvent) {
		if (window.matchMedia('(min-width: 701px)').matches) return;
		if (event.target instanceof Element && event.target.closest('.community-dialog-close')) return;
		const handle = event.currentTarget as HTMLElement;
		const dialog = handle.closest('dialog') as HTMLDialogElement | null;
		const card = handle.closest('.community-dialog-card') as HTMLDivElement | null;
		if (!dialog?.open || !card) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		communityDragDialog = dialog;
		communityDragCard = card;
		communityDragPointerId = event.pointerId;
		communityDragStartY = event.clientY;
		communityDragOffsetY = 0;
		communityDragActive = true;
		dialog.classList.add('is-dragging');
		card.style.setProperty('--sheet-drag-offset', '0px');
		handle.setPointerCapture?.(event.pointerId);
	}

	function moveCommunityDrag(event: PointerEvent) {
		if (!communityDragActive || event.pointerId !== communityDragPointerId || !communityDragCard) return;
		event.preventDefault();
		communityDragOffsetY = Math.max(0, event.clientY - communityDragStartY);
		communityDragCard.style.setProperty('--sheet-drag-offset', `${communityDragOffsetY}px`);
	}

	function endCommunityDrag(event: PointerEvent) {
		if (!communityDragActive || event.pointerId !== communityDragPointerId) return;
		const dialog = communityDragDialog;
		const card = communityDragCard;
		const shouldClose = communityDragOffsetY > SHEET_CLOSE_DRAG_PX;
		communityDragActive = false;
		communityDragDialog = null;
		communityDragCard = null;
		communityDragPointerId = null;
		communityDragStartY = 0;
		communityDragOffsetY = 0;
		dialog?.classList.remove('is-dragging');
		card?.style.setProperty('--sheet-drag-offset', '0px');
		if (shouldClose) {
			closeDialogWithAnimation(dialog);
		}
	}

	function isInHorizontalScroller(target: EventTarget | null, container: HTMLElement) {
		let el = target instanceof HTMLElement ? target : null;
		while (el && el !== container) {
			if (el.scrollWidth > el.clientWidth + 1) {
				const overflowX = getComputedStyle(el).overflowX;
				if (overflowX === 'auto' || overflowX === 'scroll') return true;
			}
			el = el.parentElement;
		}
		return false;
	}

	function startCardPullToClose(event: TouchEvent) {
		if (window.matchMedia('(min-width: 701px)').matches) return;
		if (event.touches.length !== 1) return;
		const touch = event.touches[0];
		const card = event.currentTarget as HTMLDivElement;
		const dialog = card.closest('dialog') as HTMLDialogElement | null;
		if (!dialog?.open) return;
		if (isInHorizontalScroller(event.target, card)) return;
		cardPullStartedFromDragHeader = !!(
			event.target instanceof Element &&
			event.target.closest('.attendance-sheet-handle, .community-dialog-head')
		);
		cardPullDialog = dialog;
		cardPullCard = card;
		cardPullTouchId = touch.identifier;
		cardPullStartX = touch.clientX;
		cardPullStartY = touch.clientY;
		cardPullOffsetY = 0;
		cardPullActive = false;
		cardPullStartedAtTop = cardPullStartedFromDragHeader || isCommunitySheetAtTop(card);
	}

	function moveCardPullToClose(event: TouchEvent) {
		if (cardPullTouchId === null || !cardPullCard || !cardPullDialog) return;
		const touch = Array.from(event.touches).find((item) => item.identifier === cardPullTouchId);
		if (!touch) return;
		if (!cardPullStartedAtTop && !cardPullStartedFromDragHeader) return;
		const deltaY = touch.clientY - cardPullStartY;
		if (!cardPullActive) {
			if (Math.abs(touch.clientX - cardPullStartX) > Math.abs(deltaY)) {
				cardPullStartedAtTop = false;
				return;
			}
			if (deltaY <= 0) return;
			if (!cardPullStartedFromDragHeader && !isCommunitySheetAtTop(cardPullCard)) return;
			cardPullActive = true;
			cardPullDialog.classList.add('is-dragging');
		}
		event.preventDefault();
		cardPullOffsetY = Math.max(0, deltaY);
		cardPullCard.style.setProperty('--sheet-drag-offset', `${cardPullOffsetY}px`);
	}

	function endCardPullToClose(event: TouchEvent) {
		if (cardPullTouchId === null) return;
		const changed = Array.from(event.changedTouches).find((item) => item.identifier === cardPullTouchId);
		if (!changed) return;
		const dialog = cardPullDialog;
		const card = cardPullCard;
		const shouldClose = cardPullActive && cardPullOffsetY > SHEET_CLOSE_DRAG_PX;
		cardPullDialog = null;
		cardPullCard = null;
		cardPullTouchId = null;
		cardPullStartY = 0;
		cardPullOffsetY = 0;
		cardPullActive = false;
		cardPullStartedAtTop = false;
		cardPullStartedFromDragHeader = false;
		dialog?.classList.remove('is-dragging');
		card?.style.setProperty('--sheet-drag-offset', '0px');
		if (!shouldClose || !dialog) return;
		if (dialog === attendanceRequiredDialogElement) {
			closeAttendanceRequiredDialog();
			return;
		}
		closeDialogWithAnimation(dialog);
	}

	$effect(() => {
		if (!hasPendingAttendance && attendanceRequiredDialogElement?.open) {
			closeAttendanceRequiredDialog();
		}
	});

	$effect(() => {
		const coverPromptOpen = !coverSoundLoaded || !coverSoundAnswered;
		const coverVideoLoadingOverlayOpen =
			coverSoundLoaded && coverSoundAnswered && !coverVideoReady && !coverStarted;
		const hardScrollLock = coverPromptOpen || coverVideoLoadingOverlayOpen;
		document.body.classList.toggle('dialog-open', hardScrollLock);
		document.documentElement.classList.toggle('dialog-open', hardScrollLock);

		if (hardScrollLock) {
			if (coverPromptLocked) return;
			coverPromptScrollY = window.scrollY;
			document.documentElement.style.setProperty('position', 'fixed', 'important');
			document.documentElement.style.setProperty('top', `-${coverPromptScrollY}px`, 'important');
			document.documentElement.style.setProperty('left', '0', 'important');
			document.documentElement.style.setProperty('right', '0', 'important');
			document.documentElement.style.setProperty('width', '100%', 'important');
			document.documentElement.style.setProperty('height', '100dvh', 'important');
			document.documentElement.style.setProperty('overflow', 'hidden', 'important');
			document.documentElement.style.setProperty('scrollbar-width', 'none', 'important');
			document.body.style.setProperty('position', 'fixed', 'important');
			document.body.style.setProperty('top', `-${coverPromptScrollY}px`, 'important');
			document.body.style.setProperty('left', '0', 'important');
			document.body.style.setProperty('right', '0', 'important');
			document.body.style.setProperty('width', '100%', 'important');
			document.body.style.setProperty('height', '100dvh', 'important');
			document.body.style.setProperty('overflow', 'hidden', 'important');
			document.body.style.setProperty('scrollbar-width', 'none', 'important');
			coverPromptLocked = true;
			return;
		}

		if (!coverPromptLocked) return;
		document.documentElement.style.removeProperty('position');
		document.documentElement.style.removeProperty('top');
		document.documentElement.style.removeProperty('left');
		document.documentElement.style.removeProperty('right');
		document.documentElement.style.removeProperty('width');
		document.documentElement.style.removeProperty('height');
		document.documentElement.style.removeProperty('overflow');
		document.documentElement.style.removeProperty('scrollbar-width');
		document.body.style.removeProperty('position');
		document.body.style.removeProperty('top');
		document.body.style.removeProperty('left');
		document.body.style.removeProperty('right');
		document.body.style.removeProperty('width');
		document.body.style.removeProperty('height');
		document.body.style.removeProperty('overflow');
		document.body.style.removeProperty('scrollbar-width');
		document.body.classList.remove('dialog-open');
		document.documentElement.classList.remove('dialog-open');
		coverPromptLocked = false;
		window.scrollTo(0, coverPromptScrollY);
	});

	$effect(() => {
		if (!anyDialogOpen) return;
		let touchYById = new Map<number, number>();

		const preventBackgroundWheel = (event: WheelEvent) => {
			const body = getDialogScrollBody(event.target);
			if (!body) {
				event.preventDefault();
				return;
			}
			if (shouldStopChainedScroll(body, event.deltaY)) {
				event.preventDefault();
			}
		};

		const rememberTouchStart = (event: TouchEvent) => {
			for (const touch of Array.from(event.changedTouches)) {
				touchYById.set(touch.identifier, touch.clientY);
			}
		};

		const preventBackgroundTouchMove = (event: TouchEvent) => {
			const body = getDialogScrollBody(event.target);
			const primaryTouch = event.changedTouches[0] ?? null;
			if (!body || !primaryTouch) {
				event.preventDefault();
				return;
			}

			const previousY = touchYById.get(primaryTouch.identifier);
			touchYById.set(primaryTouch.identifier, primaryTouch.clientY);
			if (previousY === undefined) return;
			const deltaY = previousY - primaryTouch.clientY;
			if (shouldStopChainedScroll(body, deltaY)) {
				event.preventDefault();
			}
		};

		const clearTouchMemory = (event: TouchEvent) => {
			for (const touch of Array.from(event.changedTouches)) {
				touchYById.delete(touch.identifier);
			}
		};

		const preventBackgroundKeyScroll = (event: KeyboardEvent) => {
			const body = getDialogScrollBody(event.target);
			if (!body) {
				if (
					event.key === ' ' ||
					event.key === 'PageUp' ||
					event.key === 'PageDown' ||
					event.key === 'Home' ||
					event.key === 'End' ||
					event.key === 'ArrowUp' ||
					event.key === 'ArrowDown'
				) {
					event.preventDefault();
				}
				return;
			}
			if (
				event.key === ' ' ||
				event.key === 'PageUp' ||
				event.key === 'PageDown' ||
				event.key === 'Home' ||
				event.key === 'End' ||
				event.key === 'ArrowUp' ||
				event.key === 'ArrowDown'
			) {
				const deltaY =
					event.key === 'ArrowUp' || event.key === 'PageUp' || event.key === 'Home'
						? -1
						: 1;
				if (shouldStopChainedScroll(body, deltaY)) {
					event.preventDefault();
				}
			}
		};

		window.addEventListener('wheel', preventBackgroundWheel, { passive: false, capture: true });
		window.addEventListener('touchstart', rememberTouchStart, { passive: true, capture: true });
		window.addEventListener('touchmove', preventBackgroundTouchMove, {
			passive: false,
			capture: true
		});
		window.addEventListener('touchend', clearTouchMemory, { passive: true, capture: true });
		window.addEventListener('touchcancel', clearTouchMemory, { passive: true, capture: true });
		window.addEventListener('keydown', preventBackgroundKeyScroll, { capture: true });

		return () => {
			touchYById = new Map();
			window.removeEventListener('wheel', preventBackgroundWheel, { capture: true });
			window.removeEventListener('touchstart', rememberTouchStart, { capture: true });
			window.removeEventListener('touchmove', preventBackgroundTouchMove, { capture: true });
			window.removeEventListener('touchend', clearTouchMemory, { capture: true });
			window.removeEventListener('touchcancel', clearTouchMemory, { capture: true });
			window.removeEventListener('keydown', preventBackgroundKeyScroll, { capture: true });
		};
	});

	onMount(() => {
		shuffledSidePicAssets = shuffleSidePics(sidePicAssets);
		sidePicCards = buildSidePicCards(shuffledSidePicAssets.map((asset) => asset.url));
		sidePicLayoutInitialized = false;
		sidePicSectionSideById.clear();
		sidePicSectionAnchorDeltaById.clear();
		sidePicFillerPlacementById.clear();
		rebuildSidePicGroups();
		scheduleSidePicsLayoutUpdate();
		sidePicsMediaQuery = window.matchMedia('(min-width: 1024px)');
		updateSidePicsVisibility();
		sidePicsMediaQuery.addEventListener('change', updateSidePicsVisibility);
		const storedSound = localStorage.getItem(coverSoundStorageKey);
		coverSoundPref = storedSound === '1' || storedSound === '0' ? storedSound : null;
		coverVideoMuted = coverSoundPref !== '1';
		if (coverSoundPref === '0') {
			coverSoundAnswered = true;
			void playCoverVideo();
		}
		coverSoundLoaded = true;
		setTimeout(() => {
			if (coverVideoEl?.paused) coverShowPlay = true;
		}, 1500);
		const localRulesAccepted = localStorage.getItem(rulesStorageKey) === '1';
		rulesAccepted = localRulesAccepted || (data.user?.rulesAccepted ?? false);
		if (localRulesAccepted !== (data.user?.rulesAccepted ?? false)) {
			dirtyForms.add('rules');
			void tick().then(() => rulesFormElement?.requestSubmit());
		}
		const storedDressUp = localStorage.getItem(dressUpStorageKey) ?? '';
		if (storedDressUp) {
			dressUpChoices = parseDressUpChoices(storedDressUp);
		}
		scheduleCoverLiftUpdate();
		editorViewportObserver = new IntersectionObserver(handleEditorViewportChange, {
			threshold: 0.02
		});
		if (pageMainElement) {
			sidePicsLayoutObserver = new ResizeObserver(() => {
				scheduleSidePicsLayoutUpdate();
			});
			sidePicsLayoutObserver.observe(pageMainElement);
		}
		const onVisibilityChange = () => {
			if (document.visibilityState === 'hidden') {
				flushFoodSaveKeepalive();
			}
		};
		const onPageHide = () => {
			flushFoodSaveKeepalive();
		};
		const onPopState = () => {
			if (skipNextDialogPopstate) {
				skipNextDialogPopstate = false;
				dialogHistoryActive = false;
				return;
			}
			const openDialogs = Array.from(document.querySelectorAll('dialog[open]')) as HTMLDialogElement[];
			const topDialog = openDialogs.at(-1) ?? null;
			if (!topDialog) return;
			if (topDialog === attendanceRequiredDialogElement) {
				closeAttendanceRequiredDialog(true);
				return;
			}
			closeDialogWithAnimation(topDialog, true);
		};

		document.addEventListener('visibilitychange', onVisibilityChange);
		document.addEventListener('close', syncDialogScrollLock, true);
		window.addEventListener('pagehide', onPageHide);
		window.addEventListener('popstate', onPopState);
		return () => {
			document.removeEventListener('visibilitychange', onVisibilityChange);
			document.removeEventListener('close', syncDialogScrollLock, true);
			window.removeEventListener('pagehide', onPageHide);
			window.removeEventListener('popstate', onPopState);
			document.body.classList.remove('dialog-open');
			document.documentElement.classList.remove('dialog-open');
			document.documentElement.style.removeProperty('position');
			document.documentElement.style.removeProperty('top');
			document.documentElement.style.removeProperty('left');
			document.documentElement.style.removeProperty('right');
			document.documentElement.style.removeProperty('width');
			document.documentElement.style.removeProperty('height');
			document.documentElement.style.removeProperty('overflow');
			document.documentElement.style.removeProperty('scrollbar-width');
			document.body.style.removeProperty('position');
			document.body.style.removeProperty('top');
			document.body.style.removeProperty('left');
			document.body.style.removeProperty('right');
			document.body.style.removeProperty('width');
			document.body.style.removeProperty('height');
			document.body.style.removeProperty('overflow');
			document.body.style.removeProperty('scrollbar-width');
			if (coverLiftRaf) {
				window.cancelAnimationFrame(coverLiftRaf);
				coverLiftRaf = 0;
			}
			if (sidePicsLayoutRaf) {
				window.cancelAnimationFrame(sidePicsLayoutRaf);
				sidePicsLayoutRaf = 0;
			}
			sidePicsMediaQuery?.removeEventListener('change', updateSidePicsVisibility);
			sidePicsMediaQuery = null;
			showSidePics = false;
			showMobileSidePics = false;
			coverPromptLocked = false;
			editorViewportObserver?.disconnect();
			editorViewportObserver = null;
			sidePicsLayoutObserver?.disconnect();
			sidePicsLayoutObserver = null;
			if (saveStateTimeout) clearTimeout(saveStateTimeout);
			for (const timer of foodInputTimers.values()) clearTimeout(timer);
		};
	});

	type ScheduleDraft = {
		arrival: number;
		departure: number;
		arrivalUnknown: boolean;
		departureUnknown: boolean;
	};
	let scheduleDrafts = $state<Record<number, ScheduleDraft>>({});

	function draftFromPerson(person: { arrivalHour: number | null; departureHour: number | null }): ScheduleDraft {
		const startSlot = hourToSlot(START_HOUR);
		const endSlot = hourToSlot(END_HOUR);
		const arrivalBase = person.arrivalHour === null ? UNKNOWN_ARRIVAL_SLOT : hourToSlot(person.arrivalHour);
		const departureBase =
			person.departureHour === null ? UNKNOWN_DEPARTURE_SLOT : hourToSlot(person.departureHour);
		const arrival = Math.max(UNKNOWN_ARRIVAL_SLOT, Math.min(arrivalBase, endSlot - 1));
		let departure = Math.max(startSlot + 1, Math.min(departureBase, UNKNOWN_DEPARTURE_SLOT));
		if (departure <= arrival) {
			departure = Math.min(UNKNOWN_DEPARTURE_SLOT, arrival + 1);
		}
		return {
			arrival,
			departure,
			arrivalUnknown: arrival === UNKNOWN_ARRIVAL_SLOT,
			departureUnknown: departure === UNKNOWN_DEPARTURE_SLOT
		};
	}

	$effect(() => {
		const next: Record<number, ScheduleDraft> = {};
		for (const person of people) {
			next[person.id] = scheduleDrafts[person.id] ?? draftFromPerson(person);
		}

		const currentIds = Object.keys(scheduleDrafts);
		const nextIds = Object.keys(next);
		const changed =
			currentIds.length !== nextIds.length || nextIds.some((id) => !scheduleDrafts[Number(id)]);

		if (changed) {
			scheduleDrafts = next;
		}
	});

	function setArrival(personId: number, value: string): number {
		const draft = scheduleDrafts[personId];
		if (!draft) return UNKNOWN_ARRIVAL_SLOT;
		const slot = Number(value);
		const endSlot = hourToSlot(END_HOUR);
		let nextArrival = Math.max(UNKNOWN_ARRIVAL_SLOT, Math.min(slot, draft.departure - 1, endSlot - 1));
		if (nextArrival >= draft.departure) {
			nextArrival = draft.departure - 1;
		}
		draft.arrival = nextArrival;
		draft.arrivalUnknown = draft.arrival === UNKNOWN_ARRIVAL_SLOT;
		scheduleDrafts = { ...scheduleDrafts };
		return nextArrival;
	}

	function setDeparture(personId: number, value: string): number {
		const draft = scheduleDrafts[personId];
		if (!draft) return UNKNOWN_DEPARTURE_SLOT;
		const slot = Number(value);
		const startSlot = hourToSlot(START_HOUR);
		let nextDeparture = Math.min(
			UNKNOWN_DEPARTURE_SLOT,
			Math.max(slot, draft.arrival + 1, startSlot + 1)
		);
		if (nextDeparture <= draft.arrival) {
			nextDeparture = draft.arrival + 1;
		}
		draft.departure = nextDeparture;
		draft.departureUnknown = draft.departure === UNKNOWN_DEPARTURE_SLOT;
		scheduleDrafts = { ...scheduleDrafts };
		return nextDeparture;
	}

	function hourToSlot(hour: number) {
		const idx = KNOWN_HOURS.indexOf(hour as (typeof KNOWN_HOURS)[number]);
		if (idx >= 0) return idx + 1;
		const nearest = KNOWN_HOURS.reduce((best, point) =>
			Math.abs(point - hour) < Math.abs(best - hour) ? point : best
		);
		return KNOWN_HOURS.indexOf(nearest) + 1;
	}

	function slotToHour(slot: number, kind: 'arrival' | 'departure'): number | null {
		if (kind === 'arrival' && slot === UNKNOWN_ARRIVAL_SLOT) return null;
		if (kind === 'departure' && slot === UNKNOWN_DEPARTURE_SLOT) return null;
		const idx = slot - 1;
		return KNOWN_HOURS[idx] ?? null;
	}

	function slotToSubmittedHour(slot: number, kind: 'arrival' | 'departure'): number {
		if (kind === 'arrival' && slot === UNKNOWN_ARRIVAL_SLOT) return UNKNOWN_ARRIVAL_HOUR;
		if (kind === 'departure' && slot === UNKNOWN_DEPARTURE_SLOT) return UNKNOWN_DEPARTURE_HOUR;
		return KNOWN_HOURS[Math.max(0, Math.min(KNOWN_HOURS.length - 1, slot - 1))];
	}

	function scheduleTrackStyle(draft: ScheduleDraft) {
		const span = UNKNOWN_DEPARTURE_SLOT - UNKNOWN_ARRIVAL_SLOT;
		const clampedArrival = Math.max(UNKNOWN_ARRIVAL_SLOT, Math.min(draft.arrival, UNKNOWN_DEPARTURE_SLOT));
		const clampedDeparture = Math.max(clampedArrival, Math.min(draft.departure, UNKNOWN_DEPARTURE_SLOT));
		const start = (clampedArrival - UNKNOWN_ARRIVAL_SLOT) / span;
		const end = (clampedDeparture - UNKNOWN_ARRIVAL_SLOT) / span;
		return `--start-ratio:${start};--end-ratio:${end};`;
	}

	function formatEventHour(hour: number) {
		if (hour <= UNKNOWN_ARRIVAL_HOUR) return '🤷 Nem tudom, mikor jövök';
		if (hour >= UNKNOWN_DEPARTURE_HOUR) return '🤷 Nem tudom, mikor megyek';
		if (hour === MIDNIGHT_HOUR) return 'Éjfél';
		if (hour === DAWN_HOUR) return 'Hajnalban';
		if (hour === MORNING_HOUR) return 'Reggel';
		if (hour === LATE_MORNING_HOUR) return 'Délelőtt';
		if (hour === NOON_HOUR) return 'Délben';
		if (hour === END_HOUR) return 'Végig';
		if (hour < 24) return `${hour.toString().padStart(2, '0')}:00`;
		return `másnap ${String(hour - 24).padStart(2, '0')}:00`;
	}

	function formatArrivalSummary(hour: number) {
		if (hour <= START_HOUR) return 'Kezdésre jövök';
		if (hour === MIDNIGHT_HOUR) return 'Éjfél után jövök';
		if (hour >= DAWN_HOUR) return `${formatEventHour(hour)} jövök`;
		return `${formatEventHour(hour)} után jövök`;
	}

	function formatDepartureSummary(hour: number) {
		if (hour >= END_HOUR) return 'Végig maradok';
		if (hour === MIDNIGHT_HOUR) return 'Éjfélig hazamegyek';
		if (hour >= DAWN_HOUR) return `${formatEventHour(hour)} hazamegyek`;
		return `${formatEventHour(hour)} előtt hazamegyek`;
	}

	function scheduleSummaryParts(arrivalHour: number | null, departureHour: number | null) {
		const arrivalText =
			arrivalHour === null ? '🤷 Nem tudom, mikor jövök' : `🛬 ${formatArrivalSummary(arrivalHour)}`;
		const departureText =
			departureHour === null
				? '🤷 Nem tudom, mikor megyek'
				: `🛫 ${formatDepartureSummary(departureHour)}`;

		return { arrivalText, departureText };
	}

	const scheduleMarks = [
		{ slot: UNKNOWN_ARRIVAL_SLOT, label: '🤷' },
		{ slot: hourToSlot(START_HOUR), label: '🚩' },
		{ slot: hourToSlot(EVENING_HOUR), label: '16' },
		{ slot: hourToSlot(LATE_EVENING_HOUR), label: '18' },
		{ slot: hourToSlot(NIGHT_HOUR), label: '20' },
		{ slot: hourToSlot(LATE_NIGHT_HOUR), label: '22' },
		{ slot: hourToSlot(MIDNIGHT_HOUR), label: '🌙' },
		{ slot: hourToSlot(MORNING_HOUR), label: '🌅' },
		{ slot: hourToSlot(NOON_HOUR), label: '☀️' },
		{ slot: hourToSlot(END_HOUR), label: '🏁' },
		{ slot: UNKNOWN_DEPARTURE_SLOT, label: '🤷' }
	] as const;

	function scheduleMarkLeft(slot: number) {
		const span = UNKNOWN_DEPARTURE_SLOT - UNKNOWN_ARRIVAL_SLOT;
		return (slot - UNKNOWN_ARRIVAL_SLOT) / span;
	}

	function isParticipantScheduleComplete(person: {
		id: number;
		attendance: string | null;
		arrivalHour: number | null;
		departureHour: number | null;
	}) {
		if (person.attendance === 'nem') return true;
		const draft = scheduleDrafts[person.id] ?? draftFromPerson(person);
		return !(draft.arrivalUnknown && draft.departureUnknown);
	}

	function rolePeopleCount(role: ParticipationRole) {
		return people.reduce(
			(count, person) => (person.attendance !== 'nem' && person.help[role] ? count + 1 : count),
			0
		);
	}

	function roleCertainPeopleCount(role: ParticipationRole) {
		return people.reduce(
			(count, person) =>
				person.attendance !== 'nem' && person.attendance !== 'talan' && person.help[role] ? count + 1 : count,
			0
		);
	}

	function roleMaybePeopleCount(role: ParticipationRole) {
		return people.reduce(
			(count, person) => (person.attendance === 'talan' && person.help[role] ? count + 1 : count),
			0
		);
	}

	function roleSignups(role: ParticipationRole) {
		return data.roleSignups[role] ?? [];
	}

	type RoleSignupListEntry = { name: string; isMaybe: boolean };

	function roleSignupEntries(role: ParticipationRole): RoleSignupListEntry[] {
		return roleSignups(role).map((signup) => ({
			name: signup.attendance === 'talan' ? `${signup.name} (talán jön)` : signup.name,
			isMaybe: signup.attendance === 'talan'
		}));
	}

	function roleSignupCertainCount(role: ParticipationRole) {
		return roleSignups(role).filter((signup) => signup.attendance !== 'talan').length;
	}

	function roleSignupMaybeCount(role: ParticipationRole) {
		return roleSignups(role).filter((signup) => signup.attendance === 'talan').length;
	}

	function publicInviteeDisplayName(invitee: { name: string }) {
		return invitee.name;
	}

	const inviteesByAttendance = $derived({
		igen: data.publicInvitees.filter((invitee) => invitee.attendance === 'igen'),
		talan: data.publicInvitees.filter((invitee) => invitee.attendance === 'talan'),
		nem: data.publicInvitees.filter((invitee) => invitee.attendance === 'nem'),
		unknown: data.publicInvitees.filter((invitee) => invitee.attendance === null)
	});

	const activeInvitees = $derived(inviteesByAttendance[inviteesTab]);

	const sleepoverInviteesByAttendance = $derived({
		igen: data.publicSleepoverInvitees.filter((invitee) => invitee.sleepover === 'igen'),
		talan: data.publicSleepoverInvitees.filter((invitee) => invitee.sleepover === 'talan'),
		ha_jon: data.publicSleepoverInvitees.filter((invitee) => invitee.sleepover === 'ha_jon'),
		nem: data.publicSleepoverInvitees.filter((invitee) => invitee.sleepover === 'nem'),
		unknown: data.publicSleepoverInvitees.filter((invitee) => invitee.sleepover === null)
	});
	const sleepoverCertainCount = $derived(sleepoverInviteesByAttendance.igen.length);
	const sleepoverMaybeCount = $derived(
		sleepoverInviteesByAttendance.talan.length + sleepoverInviteesByAttendance.ha_jon.length
	);
	const sleepoverRangeLabel = $derived(intervalLabel(sleepoverCertainCount, sleepoverMaybeCount));

	const activeSleepoverInvitees = $derived(sleepoverInviteesByAttendance[sleepoverInviteesTab]);

	function roleCountStats(role: ParticipationRole) {
		const certain = roleCertainPeopleCount(role) + roleSignupCertainCount(role);
		const maybe = roleMaybePeopleCount(role) + roleSignupMaybeCount(role);
		return {
			certain,
			total: certain + maybe,
			maybe
		};
	}

	function roleTotalCount(role: ParticipationRole) {
		return roleCountStats(role).total;
	}

	function roleMaybeOnly(role: ParticipationRole) {
		const stats = roleCountStats(role);
		return stats.total > 0 && stats.certain === 0;
	}

	function rolePeopleCountText(role: ParticipationRole) {
		const stats = roleCountStats(role);
		if (stats.total === 0) return 'Eddig senki';
		if (stats.maybe > 0) return `Eddig ${stats.certain}-${stats.total} jelentkező`;
		return `Eddig ${stats.certain} jelentkező`;
	}

	function roleSignedUpTitle(role: ParticipationRole) {
		return rolePeopleCount(role) > 0 ? 'Ki jelentkezett még?' : 'Ki jelentkezett eddig?';
	}

	let openRoleNotes = $state<Record<string, boolean>>({});
	function isRoleNotesOpen(role: ParticipationRole) {
		return openRoleNotes[role] ?? false;
	}
	function toggleRoleNotes(role: ParticipationRole, button?: HTMLElement | null) {
		const beforeTop = button?.getBoundingClientRect().top ?? null;
		openRoleNotes = { ...openRoleNotes, [role]: !isRoleNotesOpen(role) };
		if (beforeTop === null) return;
		const stopAt = performance.now() + ROLE_NOTES_TRANSITION_MS + 34;
		const keepButtonTopStable = () => {
			const afterTop = button?.getBoundingClientRect().top;
			if (afterTop === undefined) return;
			const delta = afterTop - beforeTop;
			if (Math.abs(delta) > 0.5) {
				window.scrollBy(0, delta);
			}
			if (performance.now() < stopAt) {
				requestAnimationFrame(keepButtonTopStable);
			}
		};
		requestAnimationFrame(keepButtonTopStable);
	}

</script>

<svelte:window
	onscroll={scheduleCoverLiftUpdate}
	onresize={() => {
		scheduleCoverLiftUpdate();
		scheduleSidePicsLayoutUpdate();
	}}
/>


<main
	bind:this={pageMainElement}
	onclickcapture={handleGuardedEditAttempt}
	onchangecapture={handleGuardedEditAttempt}
	onfocusincapture={handleGuardedEditAttempt}
	onpointerdowncapture={handleGuardedEditAttempt}
	oninputcapture={handleGuardedEditAttempt}
>
	{#if showSidePics}
		<div class="side-pics-layer" aria-hidden="true">
			{#each sectionSideCards as pic, index (pic.id)}
				<figure
					class={`side-pic side-pic--${pic.side}`}
					class:is-anchor-centered={pic.anchorCentered === true}
					style:--pic-top={pic.top}
					style:--pic-rotate={pic.rotate}
					style:--pic-w={pic.width}
					style:--pic-nudge={pic.nudge}
				>
					<img
						src={pic.url}
						alt=""
						loading={index < 8 ? 'eager' : 'lazy'}
						decoding="async"
						fetchpriority={index < 8 ? 'auto' : 'low'}
					/>
				</figure>
			{/each}
		</div>
	{/if}

	{#if showSidePics && coverBackdropMode === 'ambient'}
		<div class="cover-ambient" aria-hidden="true">
			<span class="cover-ambient-layer cover-ambient-layer--a"></span>
			<span class="cover-ambient-layer cover-ambient-layer--b"></span>
			<span class="cover-ambient-layer cover-ambient-layer--c"></span>
		</div>
	{:else if showSidePics && coverBackdropMode === 'snow'}
		<div class="cover-snow" aria-hidden="true">
			{#each coverSnowflakes as flake (flake.id)}
				<span
					class="cover-snowflake"
					style:--snow-x={flake.x}
					style:--snow-size={flake.size}
					style:--snow-opacity={flake.opacity}
					style:--snow-duration={flake.duration}
					style:--snow-delay={flake.delay}
					style:--snow-drift={flake.drift}
				></span>
			{/each}
		</div>
	{:else if showSidePics && coverBackdropMode === 'photos'}
		<div class="cover-side-collage" aria-hidden="true">
			{#each coverVideoSideCards as pic (pic.id)}
				<figure
					class={`cover-video-side-pic cover-video-side-pic--${pic.side}`}
					style:--pic-top={pic.top}
					style:--pic-rotate={pic.rotate}
					style:--pic-w={pic.width}
					style:--pic-nudge={pic.nudge}
				>
					<img src={pic.url} alt="" loading="eager" decoding="async" fetchpriority="auto" />
				</figure>
			{/each}
		</div>
	{/if}

	<section class="rsvp">
		{#if !coverSoundLoaded}
			<div
				class="cover-sound-prompt cover-sound-loading"
				use:portalToBody
				aria-busy="true"
				ontouchmove={preventOverlayScroll}
				onpointermove={preventOverlayScroll}
				onpointerdown={preventOverlayScroll}
				ondragstart={preventOverlayScroll}
				onwheel={preventOverlayScroll}
			>
				<span class="cover-sound-spinner" aria-label="Betöltés"></span>
			</div>
		{:else if !coverSoundAnswered}
			<div
				class="cover-sound-prompt"
				use:portalToBody
				role="dialog"
				aria-modal="true"
				aria-labelledby="cover-sound-title"
				ontouchmove={preventOverlayScroll}
				onpointermove={preventOverlayScroll}
				onpointerdown={preventOverlayScroll}
				ondragstart={preventOverlayScroll}
				onwheel={preventOverlayScroll}
			>
				<div class="cover-sound-card">
					<h2 id="cover-sound-title">Lehetünk hangosak?</h2>
					<div class="cover-sound-actions">
						<button type="button" class="cover-sound-yes" onclick={() => chooseCoverSound(true)}>Igen</button>
						<button type="button" class="cover-sound-no" onclick={() => chooseCoverSound(false)}>Nem</button>
					</div>
				</div>
			</div>
		{:else if !coverVideoReady && !coverStarted}
			<div
				class="cover-sound-prompt cover-sound-loading"
				use:portalToBody
				aria-busy="true"
				ontouchmove={preventOverlayScroll}
				onpointermove={preventOverlayScroll}
				onpointerdown={preventOverlayScroll}
				ondragstart={preventOverlayScroll}
				onwheel={preventOverlayScroll}
			>
				<span class="cover-sound-spinner" aria-label="Betöltés"></span>
			</div>
		{/if}
		<button
			type="button"
			class="cover-music"
			class:is-visible={coverGone}
			class:is-on={!coverVideoMuted}
			aria-label={coverVideoMuted ? 'Hang bekapcsolása' : 'Hang kikapcsolása'}
			aria-pressed={!coverVideoMuted}
			onclick={() => setCoverSound(coverVideoMuted)}
		>
			<span class="cover-music-icon" aria-hidden="true">
				<span class="cover-music-emoji" class:is-active={!coverVideoMuted}>🔊</span>
				<span class="cover-music-emoji" class:is-active={coverVideoMuted}>🔇</span>
			</span>
			<svg class="cover-music-wave" viewBox="0 0 120 40" aria-hidden="true">
				<g class="cover-music-waves">
					{#each waveLines as line (line.id)}
						<path
							d={line.d}
							style:--dur={line.dur}
							style:--delay={line.delay}
							style:stroke-width={line.width}
							style:opacity={line.opacity}
						/>
					{/each}
				</g>
				<path class="cover-music-flat" d="M0 20 H144" />
			</svg>
		</button>
		<div class="cover-title-anchor" style:translate={`0 -${titleLift}px`}>
			<div class="cover-overlay" bind:this={coverTitleEl}>
				{#if data.user}
					<h1>Kedves {inviteHeading}!</h1>
					<p class="intro-text">{inviteIntroText}</p>
					<p class="intro-details">
						<span><span aria-hidden="true">🕒</span> Január 23</span>
						<span><span aria-hidden="true">🏡</span> Békásmegyer</span>
					</p>
				{:else}
					<h1>Meghívó</h1>
				{/if}
			</div>
		</div>
		<div class="cover-video" bind:this={coverWrapEl} style:translate={`0 -${coverLift}px`}>
			<div class="cover-video-frame">
			<video
				bind:this={coverVideoEl}
				src={coverVideo}
				poster={coverPoster}
				style:transform={`translateY(${coverPan}px) scale(${coverScale})`}
				loop
				playsinline
				disablepictureinpicture
				disableremoteplayback
				controlslist="nodownload noplaybackrate noremoteplayback nofullscreen"
				preload="auto"
				bind:muted={coverVideoMuted}
				onloadeddata={() => coverSoundAnswered && void playCoverVideo()}
				oncanplay={() => (coverVideoReady = true)}
				onplaying={() => {
					coverShowPlay = false;
					coverStarted = true;
				}}
				onpause={() => (coverShowPlay = true)}
			></video>
			{#if !coverStarted}
				<img class="cover-poster" src={coverPoster} alt="" aria-hidden="true" style:transform={`translateY(${coverPan}px) scale(${coverScale})`} />
				{#if !coverVideoReady}
					<span class="cover-video-spinner" aria-label="Betöltés"></span>
				{/if}
			{/if}
			</div>
			{#if coverShowPlay && coverSoundAnswered}
				<button type="button" class="cover-video-play" aria-label="Lejátszás" onclick={() => void playCoverVideo()}>
					▶
				</button>
			{/if}
		</div>

		<div class="rsvp-card">
		<div class="cover-content" bind:this={coverContentEl}>
			<button
				type="button"
				class="cover-video-sound"
				aria-label={coverVideoMuted ? 'Hang bekapcsolása' : 'Hang kikapcsolása'}
				aria-pressed={!coverVideoMuted}
				onclick={() => setCoverSound(coverVideoMuted)}
			>
				<svg class="cover-video-sound-icon" viewBox="0 0 24 24" aria-hidden="true">
					<path d="M4 10h4l5-4v12l-5-4H4z"></path>
					<path d="M16 9c1.6 1.2 1.6 4.8 0 6"></path>
					<path d="M18.5 7c3 2.4 3 7.6 0 10"></path>
					{#if coverVideoMuted}
						<path class="cover-video-sound-mute" d="M5 5l14 14"></path>
					{/if}
				</svg>
			</button>
			<span
				class="cover-scroll-hint"
				class:cover-scroll-hint-hidden={coverLift > 100}
				aria-hidden="true"
			>
				<svg viewBox="0 0 28 20" width="2.6rem" height="1.8rem">
					<polyline points="3,3 14,11 25,3" />
					<polyline points="3,11 14,19 25,11" />
				</svg>
			</span>
		{#if data.user}
			<p class="intro-subtext">{inviteMagicText} <span aria-hidden="true">🪄</span></p>
			{#if isSingleInvite}
				{#if soloPerson}
					<div class={`person participation-zone ${soloPerson.attendance ? 'is-complete' : ''}`}>
						<form
							method="POST"
							action="?/saveAttendance"
							use:enhance={autosaveEnhance}
							class="person-attendance"
							onchange={submitOnChange}
						>
							<input type="hidden" name="participantId" value={soloPerson.id} />
							<fieldset>
								<legend class="sleepover-question">Részt veszel az ünneplésen?</legend>
								{@render triStateChoices('attendance', soloPerson.attendance, (value) => setLocalAttendance(soloPerson.id, value))}
							</fieldset>
						</form>
					</div>
				{/if}
			{:else}
				<p class="sleepover-question">Részt vesztek az ünneplésen?</p>
				{#each people as person (person.key)}
					<div class={`person participation-zone ${person.attendance ? 'is-complete' : ''}`}>
						<div class="person-name">
							<p class="person-salutation">{person.name}</p>
							{#if person.fullName}
								<p class="person-fullname">{person.fullName}</p>
							{/if}
						</div>
						<form
							method="POST"
							action="?/saveAttendance"
							use:enhance={autosaveEnhance}
							class="person-attendance"
							onchange={submitOnChange}
						>
							<input type="hidden" name="participantId" value={person.id} />
							<fieldset>
								<legend class="visually-hidden">{person.name} részvétele</legend>
								{@render triStateChoices('attendance', person.attendance, (value) => setLocalAttendance(person.id, value))}
							</fieldset>
						</form>
					</div>
				{/each}
			{/if}
			<p class="invite-note">{bringSomeoneText}</p>
			{#if data.publicInvitees.length > 0}
				<button
					type="button"
					class="others-open-button"
					onclick={() => openCommunityDialog('community-invitees-dialog')}
				>
					Meghívottak ({data.publicInvitees.length})
				</button>
				<dialog
					id="community-invitees-dialog"
					class="community-dialog"
					onclick={(event) => {
						if (event.target === event.currentTarget) closeCommunityDialog(event);
					}}
				>
					<div
						class="community-dialog-card"
						ontouchstart={startCardPullToClose}
						ontouchmove={moveCardPullToClose}
						ontouchend={endCardPullToClose}
						ontouchcancel={endCardPullToClose}
					>
						<div
							class="attendance-sheet-handle"
							aria-hidden="true"
							onpointerdown={startCommunityDrag}
							onpointermove={moveCommunityDrag}
							onpointerup={endCommunityDrag}
							onpointercancel={endCommunityDrag}
						></div>
						<div
							class="community-dialog-head"
							onpointerdown={startCommunityDrag}
							onpointermove={moveCommunityDrag}
							onpointerup={endCommunityDrag}
							onpointercancel={endCommunityDrag}
						>
							<h5>Meghívottak</h5>
							<button type="button" class="ghost community-dialog-close" onclick={closeCommunityDialog}>✕</button>
						</div>
						<div class="community-dialog-body">
							<div class="invitees-tabs" role="tablist" aria-label="Részvétel szerinti szűrés">
								<button
									type="button"
									class="invitees-tab"
									class:is-active={inviteesTab === 'igen'}
									role="tab"
									aria-selected={inviteesTab === 'igen'}
									onclick={() => (inviteesTab = 'igen')}
								>
									Ott lesz ({inviteesByAttendance.igen.length})
								</button>
								<button
									type="button"
									class="invitees-tab"
									class:is-active={inviteesTab === 'talan'}
									role="tab"
									aria-selected={inviteesTab === 'talan'}
									onclick={() => (inviteesTab = 'talan')}
								>
									Talán ({inviteesByAttendance.talan.length})
								</button>
								<button
									type="button"
									class="invitees-tab"
									class:is-active={inviteesTab === 'nem'}
									role="tab"
									aria-selected={inviteesTab === 'nem'}
									onclick={() => (inviteesTab = 'nem')}
								>
									Nem jön ({inviteesByAttendance.nem.length})
								</button>
								<button
									type="button"
									class="invitees-tab"
									class:is-active={inviteesTab === 'unknown'}
									role="tab"
									aria-selected={inviteesTab === 'unknown'}
									onclick={() => (inviteesTab = 'unknown')}
								>
									Nem válaszolt ({inviteesByAttendance.unknown.length})
								</button>
							</div>
							<div class="community-table-wrap">
								<table class="community-table">
									<thead>
										<tr>
											<th>Név</th>
										</tr>
									</thead>
									<tbody>
										{#if activeInvitees.length > 0}
											{#each activeInvitees as invitee, index (index)}
												<tr>
													<td data-label="Név">{publicInviteeDisplayName(invitee)}</td>
												</tr>
											{/each}
										{:else}
											<tr>
												<td data-label="Név">Nincs megjeleníthető név ebben a kategóriában.</td>
											</tr>
										{/if}
									</tbody>
								</table>
							</div>
						</div>
					</div>
				</dialog>
			{/if}
		{:else}
			<p class="error">Ehhez az oldalhoz személyes meghívólink szükséges.</p>
		{/if}
		</div>
		</div>
	</section>

	{#if form?.error}
		<p class="error">{form.error}</p>
	{/if}

	<div
		class={`save-toast save-toast--${saveState} ${saveState === 'idle' ? 'is-hidden' : ''}`}
		role="status"
		aria-live="polite"
	>
		{#if saveState === 'saving'}
			<span class="save-spinner" aria-hidden="true"></span>
		{/if}
		<span>{saveMessage}</span>
	</div>

	<section class="content" data-side-anchor="location">
		<h2>Helyszín</h2>
		<div class="location-compact">
			<div class="location-main">
				<div class="location-address-row">
					<p class="location-address">📍 1039 Budapest, Barátpatak utca 6/b</p>
					<span class="location-web-group">
						<span class="location-web-icon" aria-hidden="true">🏠</span>
						<a class="location-web" href="https://kupolavilla.com/" target="_blank" rel="noopener noreferrer">Kupolavilla</a>
					</span>
				</div>
				<div class="location-tabs" role="tablist" aria-label="Helyszín információk">
					<button
						type="button"
						class="location-tab"
						class:is-active={locationInfoTab === 'place'}
						role="tab"
						aria-selected={locationInfoTab === 'place'}
						onclick={() => toggleLocationTab('place')}
					>
						A helyszínről
					</button>
					<button
						type="button"
						class="location-tab"
						class:is-active={locationInfoTab === 'travel'}
						role="tab"
						aria-selected={locationInfoTab === 'travel'}
						onclick={() => toggleLocationTab('travel')}
					>
						Odajutás
					</button>
				</div>
				<div class="location-panel" class:is-open={locationInfoTab !== null} bind:this={locationPanelEl}>
					<div class="location-panel-inner" bind:this={locationPanelInner}>
							{#if locationPanelTab === 'place'}
								<p>
                  A legjobb hely, ahol az elmúlt egy évben saját születésnapot tartottam. Nyugodt környék, az utca végén Duna, otthonos belső tér.<br>
                  Vannak nagyobb terek és kisebb szobák is, sok külön mosdó, több konyha. Most az alsó szint is a miénk lesz, főleg, hogy sokan tudjunk ottaludni.
                  Lesznek csendes részek, ahova el lehet vonulni pihenni.<br>
                  Az alsó szint legkésőbb este 7-től lesz a miénk, attól függ, hogy meddig tart ott egy családi ebéd. Másnap pedig vagy délelőtt 10-ig maradhatunk,
                  vagy ha nem lesz arra a napra más vendég, akkor ameddig jól esik.
                </p>
							{:else}
                <p>
                  🚗 Ha autóval jössz, ezt a címet érdemes megadni (szemben lévő ház), különben furcsán hoz:
                  <a href="https://maps.app.goo.gl/XuoU3bwgTT8krDuw5" target="_blank" rel="noopener noreferrer">
                    Google Maps link
                  </a>
                </p>
								<p>
                  🚌 Ha tömegközlekedéssel jössz, és nincs kedved sétálni, akkor majd szólj a közös beszélgetős csoportban, hogy valaki elhozzon a megállótól.
                </p>
							{/if}
					</div>
				</div>
			</div>
		</div>
	</section>

	<section class="content" data-attendance-guard>
		<h2>Időpont</h2>
		<div class="time-overview">
			<div class="time-cards">
				<div class="time-card">
					<p class="time-card-label">⏰ Kezdés</p>
					<p class="time-card-value">január 23., 14:00 körül</p>
				</div>
				<div class="time-card">
					<p class="time-card-label">🏁 Vége</p>
					<p class="time-card-value">másnap délelőtt (vagy még később)</p>
				</div>
			</div>
			<p class="time-note">Bármikor lehet jönni és elmenni, de nagy segítség, ha meg tudod adni, hogy mikor, mert úgy alakítjuk a programot, ételt és a helyszín elrendezését.</p>
		</div>

		{#if data.user}
			{@const scheduleSectionComplete = people.every((person) => isParticipantScheduleComplete(person))}
			<div class={`schedule-card participation-zone ${scheduleSectionComplete ? 'is-complete' : ''}`}>
				<!-- <h3>{scheduleHeading}</h3> -->
				{#if isSingleInvite}
					{#if soloPerson}
						{#if soloPerson.attendance === 'nem'}
							<p class="schedule-declined">{declinedMessage}</p>
						{:else}
							{@const draft = scheduleDrafts[soloPerson.id] ?? draftFromPerson(soloPerson)}
							<form
								method="POST"
								action="?/saveSchedule"
								use:enhance={autosaveEnhance}
								class="schedule-form"
								onchange={submitOnChange}
							>
								<input type="hidden" name="participantId" value={soloPerson.id} />
								<input
									type="hidden"
									name="arrivalHour"
									value={String(slotToSubmittedHour(draft.arrival, 'arrival'))}
								/>
								<input
									type="hidden"
									name="departureHour"
									value={String(slotToSubmittedHour(draft.departure, 'departure'))}
								/>
								<div class="schedule-compact">
									<p class="schedule-summary schedule-summary-parts">
										<span class="schedule-summary-part">{scheduleSummaryParts(
											slotToHour(draft.arrival, 'arrival'),
											slotToHour(draft.departure, 'departure')
										).arrivalText}</span>
										<span class="schedule-summary-part">{scheduleSummaryParts(
											slotToHour(draft.arrival, 'arrival'),
											slotToHour(draft.departure, 'departure')
										).departureText}</span>
									</p>
									<div class="range-dual" style={scheduleTrackStyle(draft)}>
										<input
											class="range-handle"
											type="range"
											name="arrivalSlot"
											min={UNKNOWN_ARRIVAL_SLOT}
											max={UNKNOWN_DEPARTURE_SLOT}
											step="1"
											value={String(draft.arrival)}
											oninput={(event) => {
												const target = event.currentTarget as HTMLInputElement;
												target.value = String(setArrival(soloPerson.id, target.value));
											}}
										/>
										<input
											class="range-handle"
											type="range"
											name="departureSlot"
											min={UNKNOWN_ARRIVAL_SLOT}
											max={UNKNOWN_DEPARTURE_SLOT}
											step="1"
											value={String(draft.departure)}
											oninput={(event) => {
												const target = event.currentTarget as HTMLInputElement;
												target.value = String(setDeparture(soloPerson.id, target.value));
											}}
										/>
									</div>
									<div class="schedule-scale">
										{#each scheduleMarks as mark (mark.slot)}
											<span class="schedule-scale-mark" style={`--mark-ratio:${scheduleMarkLeft(mark.slot)};`}>
												{mark.label}
											</span>
										{/each}
									</div>
								</div>
							</form>
						{/if}
					{/if}
				{:else}
					{#each people as person (person.key)}
						<div class="schedule-person">
							<p class="schedule-name">{person.name}</p>
							{#if person.attendance === 'nem'}
								<p class="schedule-declined">❌ Nem jön</p>
							{:else}
								{@const draft = scheduleDrafts[person.id] ?? draftFromPerson(person)}
								<form
									method="POST"
									action="?/saveSchedule"
									use:enhance={autosaveEnhance}
									class="schedule-form"
									onchange={submitOnChange}
								>
									<input type="hidden" name="participantId" value={person.id} />
									<input
										type="hidden"
										name="arrivalHour"
										value={String(slotToSubmittedHour(draft.arrival, 'arrival'))}
									/>
									<input
										type="hidden"
										name="departureHour"
										value={String(slotToSubmittedHour(draft.departure, 'departure'))}
									/>
									<div class="schedule-compact">
										<p class="schedule-summary schedule-summary-parts">
											<span class="schedule-summary-part">{scheduleSummaryParts(
												slotToHour(draft.arrival, 'arrival'),
												slotToHour(draft.departure, 'departure')
											).arrivalText}</span>
											<span class="schedule-summary-part">{scheduleSummaryParts(
												slotToHour(draft.arrival, 'arrival'),
												slotToHour(draft.departure, 'departure')
											).departureText}</span>
										</p>
										<div class="range-dual" style={scheduleTrackStyle(draft)}>
											<input
												class="range-handle"
												type="range"
												name="arrivalSlot"
												min={UNKNOWN_ARRIVAL_SLOT}
												max={UNKNOWN_DEPARTURE_SLOT}
												step="1"
												value={String(draft.arrival)}
												oninput={(event) => {
													const target = event.currentTarget as HTMLInputElement;
													target.value = String(setArrival(person.id, target.value));
												}}
											/>
											<input
												class="range-handle"
												type="range"
												name="departureSlot"
												min={UNKNOWN_ARRIVAL_SLOT}
												max={UNKNOWN_DEPARTURE_SLOT}
												step="1"
												value={String(draft.departure)}
												oninput={(event) => {
													const target = event.currentTarget as HTMLInputElement;
													target.value = String(setDeparture(person.id, target.value));
												}}
											/>
										</div>
										<div class="schedule-scale">
											{#each scheduleMarks as mark (mark.slot)}
												<span class="schedule-scale-mark" style={`--mark-ratio:${scheduleMarkLeft(mark.slot)};`}>
													{mark.label}
												</span>
											{/each}
										</div>
									</div>
								</form>
							{/if}
						</div>
					{/each}
				{/if}
			</div>
		{/if}
	</section>

	<section class="content" data-attendance-guard data-side-anchor="sleepover">
		<h2>Ottalvás 🛏️</h2>
		<p>
      Legalább 26 ember ott tud aludni ágyakon és kihúzhatós kanapékon (a legtöbb kétszemélyes). Ágyneműt is kapunk. 
      Ezt a számot saját dolgok hozásával, összebújással, földön alvással nagy mértékben tudjuk növelni.
    </p>

		{#if data.user}
			{#if isSingleInvite}
				{#if soloPerson}
					<div class={`person participation-zone ${soloPerson.sleepover ? 'is-complete' : ''}`}>
						{#if soloPerson.attendance === 'nem'}
							<p class="schedule-declined">{declinedMessage}</p>
						{:else}
							<form
								method="POST"
								action="?/saveSleepover"
								use:enhance={autosaveEnhance}
								class="person-attendance"
								onchange={submitOnChange}
							>
								<input type="hidden" name="participantId" value={soloPerson.id} />
								<fieldset>
									<legend class="sleepover-question">Tervezel ott aludni?</legend>
									{@render triStateChoices('attendance', soloPerson.sleepover, null, soloPerson.attendance === 'talan' ? 'Ha jövök' : 'Igen')}
								</fieldset>
							</form>
						{/if}
					</div>
				{/if}
			{:else}
				<p class="sleepover-question">Terveztek ott aludni?</p>
				{#each people as person (person.key)}
					<div class={`person participation-zone ${person.sleepover ? 'is-complete' : ''}`}>
						<p class="sleepover-name">{person.name}</p>
						{#if person.attendance === 'nem'}
							<p class="schedule-declined person-attendance-declined">❌ Nem jön</p>
						{:else}
							<form
								method="POST"
								action="?/saveSleepover"
								use:enhance={autosaveEnhance}
								class="person-attendance"
								onchange={submitOnChange}
							>
								<input type="hidden" name="participantId" value={person.id} />
								<fieldset>
									<legend class="visually-hidden">{person.name} ottalvása</legend>
									{@render triStateChoices('attendance', person.sleepover, null, person.attendance === 'talan' ? 'Ha jövök' : 'Igen')}
								</fieldset>
							</form>
						{/if}
					</div>
				{/each}
			{/if}
			{#if data.publicSleepoverInvitees.length > 0}
				<button
					type="button"
					class="others-open-button"
					onclick={() => openCommunityDialog('community-sleepover-dialog')}
				>
					Ki alszik ott? ({sleepoverRangeLabel})
				</button>
				<dialog
					id="community-sleepover-dialog"
					class="community-dialog"
					onclick={(event) => {
						if (event.target === event.currentTarget) closeCommunityDialog(event);
					}}
				>
					<div
						class="community-dialog-card"
						ontouchstart={startCardPullToClose}
						ontouchmove={moveCardPullToClose}
						ontouchend={endCardPullToClose}
						ontouchcancel={endCardPullToClose}
					>
						<div
							class="attendance-sheet-handle"
							aria-hidden="true"
							onpointerdown={startCommunityDrag}
							onpointermove={moveCommunityDrag}
							onpointerup={endCommunityDrag}
							onpointercancel={endCommunityDrag}
						></div>
						<div
							class="community-dialog-head"
							onpointerdown={startCommunityDrag}
							onpointermove={moveCommunityDrag}
							onpointerup={endCommunityDrag}
							onpointercancel={endCommunityDrag}
						>
							<h5>Ki alszik ott?</h5>
							<button type="button" class="ghost community-dialog-close" onclick={closeCommunityDialog}>✕</button>
						</div>
						<div class="community-dialog-body">
							<div class="invitees-tabs" role="tablist" aria-label="Ottalvás szerinti szűrés">
								<button
									type="button"
									class="invitees-tab"
									class:is-active={sleepoverInviteesTab === 'igen'}
									role="tab"
									aria-selected={sleepoverInviteesTab === 'igen'}
									onclick={() => (sleepoverInviteesTab = 'igen')}
								>
									Ott alszik ({sleepoverInviteesByAttendance.igen.length})
								</button>
								<button
									type="button"
									class="invitees-tab"
									class:is-active={sleepoverInviteesTab === 'talan'}
									role="tab"
									aria-selected={sleepoverInviteesTab === 'talan'}
									onclick={() => (sleepoverInviteesTab = 'talan')}
								>
									Talán ({sleepoverInviteesByAttendance.talan.length})
								</button>
								<button
									type="button"
									class="invitees-tab"
									class:is-active={sleepoverInviteesTab === 'ha_jon'}
									role="tab"
									aria-selected={sleepoverInviteesTab === 'ha_jon'}
									onclick={() => (sleepoverInviteesTab = 'ha_jon')}
								>
									Ha jön ({sleepoverInviteesByAttendance.ha_jon.length})
								</button>
								<button
									type="button"
									class="invitees-tab"
									class:is-active={sleepoverInviteesTab === 'nem'}
									role="tab"
									aria-selected={sleepoverInviteesTab === 'nem'}
									onclick={() => (sleepoverInviteesTab = 'nem')}
								>
									Nem alszik ott ({sleepoverInviteesByAttendance.nem.length})
								</button>
								<button
									type="button"
									class="invitees-tab"
									class:is-active={sleepoverInviteesTab === 'unknown'}
									role="tab"
									aria-selected={sleepoverInviteesTab === 'unknown'}
									onclick={() => (sleepoverInviteesTab = 'unknown')}
								>
									Nem válaszolt ({sleepoverInviteesByAttendance.unknown.length})
								</button>
							</div>
							<div class="community-table-wrap">
								<table class="community-table">
									<thead>
										<tr>
											<th>Név</th>
										</tr>
									</thead>
									<tbody>
										{#if activeSleepoverInvitees.length > 0}
											{#each activeSleepoverInvitees as invitee, index (index)}
												<tr>
													<td data-label="Név">{publicInviteeDisplayName(invitee)}</td>
												</tr>
											{/each}
										{:else}
											<tr>
												<td data-label="Név">Nincs megjeleníthető név ebben a kategóriában.</td>
											</tr>
										{/if}
									</tbody>
								</table>
							</div>
						</div>
					</div>
				</dialog>
			{/if}
		{:else}
			<p class="placeholder">A meghívólink megnyitása után {pl('tudsz', 'tudtok')} itt választani.</p>
		{/if}
	</section>

	<section class="content" data-attendance-guard>
		<div data-side-anchor="world">
			<h2>Mit fogunk csinálni? 🎈</h2>
			<p>
				Játszunk, alkotunk, szeretjük egymást, eszünk-iszunk, barátpatakká folyunk össze.
        Viszünk valamit magunkból, és sokszorosan visszakapjuk másoktól, közös kis világot formálunk.
			</p>
      <p>
        Alább {pl('láthatsz', 'láthattok')} néhány javaslatot, ahogy hozzá {pl('tudsz', 'tudtok')} tenni eme varázsos naphoz, 
        és le is {pl('írhatod a terveidet', 'írhatjátok a terveiteket')}, hogy együtt tudjunk tervezkedni, szervezkedni, izgatottan várakozni. 
        Lehet semmire sem jelentkezni, mindenre jelentkezni háromszor, meg ami közte van.
      </p>
		</div>

		<section class="world-main-section">
		<h3 class="world-main-heading" class:is-complete={foodSectionComplete}>Étel és ital</h3>
		{#if data.user}
			<form
				method="POST"
				action="?/saveFood"
				use:enhance={autosaveEnhance}
				class="food-form"
				bind:this={foodFormElement}
			>
				<div class={`participation-zone ${mainDishValue.trim().length > 0 ? 'is-complete' : ''}`} data-side-anchor="food-main">
					<h4>🍲 Főételek</h4>
					<p class="role-description">
            Hatalmas kívánságom, hogy ne haljunk éhen a születésnapomon, és amennyire megoldható, a saját kezünkkel simogassuk életre az ételt.<br>
            Jöhet ide uzsonna, vacsora, éjféli, reggeli, köret, saláta, savanyúság, aznap elejtett mamut stb.
          </p>
					{#if !showMainDishEditor && hasAnyNonDeclinedParticipant}
						<button
							type="button"
							class="option participation-option toggle-option text-editor-button"
							class:is-selected={mainDishValue.trim().length > 0}
							onclick={() => (showMainDishEditor = true)}
						>
							<span class="option-icon" aria-hidden="true">✍️</span>
							<span class="option-label">{pl('Szeretnék', 'Szeretnénk')} főételt hozni...</span>
						</button>
					{/if}
					{#if showMainDishEditor && hasAnyNonDeclinedParticipant}
						<div
							bind:this={mainDishEditorElement}
							transition:slide={{ duration: ROLE_NOTES_TRANSITION_MS }}
						>
							<label class="food-field">
								<textarea
									class="fancy-textarea"
									name="mainDish"
									rows="5"
									maxlength="4000"
									placeholder="Mit hoznál főételnek, nagyjából hány adag, miben tudna más segíteni, mitől mentes esetleg stb."
									oninput={() => submitDebounced('food', 'mainDish')}
									bind:value={mainDishValue}
									bind:this={mainDishTextareaElement}
								></textarea>
							</label>
						</div>
					{:else}
						<input type="hidden" name="mainDish" value={mainDishValue} />
					{/if}
					{#if showMainDishEditor && hasAnyNonDeclinedParticipant}
						<div class="shared-visibility-row">
							<button
								type="button"
								class="others-open-button"
								disabled={hasPendingAttendance}
								onclick={() => openCommunityDialog('community-main-dish-dialog')}
							>
								Mit hoz más? ({mainDishCommunityRangeLabel})
							</button>
						</div>
					{:else}
						<div class="others-open-row">
							{#if !hasAnyNonDeclinedParticipant}
								<p class="schedule-declined">{declinedMessage}</p>
							{/if}
							<button
								type="button"
								class="others-open-button"
								disabled={hasPendingAttendance}
								onclick={() => openCommunityDialog('community-main-dish-dialog')}
							>
								Mit hoz más? ({mainDishCommunityRangeLabel})
							</button>
						</div>
					{/if}
					<dialog
						id="community-main-dish-dialog"
							class="community-dialog"
							onclick={(event) => {
								if (event.target === event.currentTarget) closeCommunityDialog(event);
							}}
						>
							<div
								class="community-dialog-card"
								ontouchstart={startCardPullToClose}
								ontouchmove={moveCardPullToClose}
								ontouchend={endCardPullToClose}
								ontouchcancel={endCardPullToClose}
							>
								<div
									class="attendance-sheet-handle"
									aria-hidden="true"
									onpointerdown={startCommunityDrag}
									onpointermove={moveCommunityDrag}
									onpointerup={endCommunityDrag}
									onpointercancel={endCommunityDrag}
								></div>
								<div
									class="community-dialog-head"
									onpointerdown={startCommunityDrag}
									onpointermove={moveCommunityDrag}
									onpointerup={endCommunityDrag}
									onpointercancel={endCommunityDrag}
								>
									<h5>Mások főételei</h5>
									<button type="button" class="ghost community-dialog-close" onclick={closeCommunityDialog}>✕</button>
								</div>
								<div class="community-dialog-body">
									{#if data.communityNotes.mainDish.length === 0}
										<p class="community-note-text">Még senki nem írt ide.</p>
									{/if}
									<ul class="community-note-list">
										{#each data.communityNotes.mainDish as note, index (index)}
											<li class="community-note-item">
												<div class="community-note-authors">
																		{#each note.authors as author, authorIndex (`main-dish-author-${index}-${authorIndex}`)}
																											<span class="community-note-author">{author.name}{#if author.attendance === 'talan'}{' '}<span class="community-note-maybe">(talán jön)</span>{/if}</span>
													{/each}
												</div>
												<p class="community-note-text">{note.text}</p>
											</li>
										{/each}
									</ul>
								</div>
							</div>
						</dialog>
				</div>
				<div class={`participation-zone ${otherFoodValue.trim().length > 0 ? 'is-complete' : ''}`} data-side-anchor="food-sweets">
					<h4>🍰 Finomságok</h4>
					<p class="role-description">Sós és édes sütemény, tea, gyümölcs, forró vagy hűvös csokoládé stb. stb. stb. csak sok-sok szeretet legyen benne!</p>
					{#if !showOtherFoodEditor && hasAnyNonDeclinedParticipant}
						<button
							type="button"
							class="option participation-option toggle-option text-editor-button"
							class:is-selected={otherFoodValue.trim().length > 0}
							onclick={() => (showOtherFoodEditor = true)}
						>
							<span class="option-icon" aria-hidden="true">✍️</span>
							<span class="option-label">{pl('Szeretnék', 'Szeretnénk')} finomságot hozni...</span>
						</button>
					{/if}
					{#if showOtherFoodEditor && hasAnyNonDeclinedParticipant}
						<div
							bind:this={otherFoodEditorElement}
							transition:slide={{ duration: ROLE_NOTES_TRANSITION_MS }}
						>
							<label class="food-field">
								<textarea
									class="fancy-textarea"
									name="otherFood"
									rows="5"
									maxlength="4000"
									placeholder="Finomságok végtelen listája..."
									oninput={() => submitDebounced('food', 'otherFood')}
									bind:value={otherFoodValue}
									bind:this={otherFoodTextareaElement}
								></textarea>
							</label>
						</div>
					{:else}
						<input type="hidden" name="otherFood" value={otherFoodValue} />
					{/if}
					{#if showOtherFoodEditor && hasAnyNonDeclinedParticipant}
						<div class="shared-visibility-row">
							<button
								type="button"
								class="others-open-button"
								disabled={hasPendingAttendance}
								onclick={() => openCommunityDialog('community-other-food-dialog')}
							>
								Mit hoz más? ({otherFoodCommunityRangeLabel})
							</button>
							<p class="shared-visibility-note">👀 Ezt más is látja.</p>
						</div>
					{:else}
						<div class="others-open-row">
							{#if !hasAnyNonDeclinedParticipant}
								<p class="schedule-declined">{declinedMessage}</p>
							{/if}
							<button
								type="button"
								class="others-open-button"
								disabled={hasPendingAttendance}
								onclick={() => openCommunityDialog('community-other-food-dialog')}
							>
								Mit hoz más? ({otherFoodCommunityRangeLabel})
							</button>
						</div>
					{/if}
					<dialog
						id="community-other-food-dialog"
						class="community-dialog"
						onclick={(event) => {
							if (event.target === event.currentTarget) closeCommunityDialog(event);
						}}
					>
							<div
								class="community-dialog-card"
								ontouchstart={startCardPullToClose}
								ontouchmove={moveCardPullToClose}
								ontouchend={endCardPullToClose}
								ontouchcancel={endCardPullToClose}
							>
								<div
									class="attendance-sheet-handle"
									aria-hidden="true"
									onpointerdown={startCommunityDrag}
									onpointermove={moveCommunityDrag}
									onpointerup={endCommunityDrag}
									onpointercancel={endCommunityDrag}
								></div>
								<div
									class="community-dialog-head"
									onpointerdown={startCommunityDrag}
									onpointermove={moveCommunityDrag}
									onpointerup={endCommunityDrag}
									onpointercancel={endCommunityDrag}
								>
									<h5>Mások finomságai</h5>
									<button type="button" class="ghost community-dialog-close" onclick={closeCommunityDialog}>✕</button>
								</div>
								<div class="community-dialog-body">
									{#if data.communityNotes.otherFood.length === 0}
										<p class="community-note-text">Még senki nem írt ide.</p>
									{/if}
									<ul class="community-note-list">
										{#each data.communityNotes.otherFood as note, index (index)}
											<li class="community-note-item">
												<div class="community-note-authors">
													{#each note.authors as author, authorIndex (`other-food-author-${index}-${authorIndex}`)}
																											<span class="community-note-author">{author.name}{#if author.attendance === 'talan'}{' '}<span class="community-note-maybe">(talán jön)</span>{/if}</span>
													{/each}
												</div>
												<p class="community-note-text">{note.text}</p>
											</li>
										{/each}
									</ul>
								</div>
							</div>
						</dialog>
				</div>
				</form>
		{:else}
			<p class="placeholder">A meghívólink megnyitása után tudsz itt válaszolni.</p>
		{/if}
		</section>

		<section class="world-main-section" data-side-anchor="activities">
		<h3 class="world-main-heading" class:is-complete={activitiesSectionComplete}>Játszás és tevékenységek</h3>
		{#if data.user}
				<form
					method="POST"
					action="?/saveActivities"
					use:enhance={autosaveEnhance}
					class="food-form"
					bind:this={activitiesFormElement}
				>
					<div class={`participation-zone ${activitiesBySection.activity.trim().length > 0 ? 'is-complete' : ''}`}>
						<h4>🎯 Tevékenységek</h4>
						<p class="role-description">
              {pl('Tartsd', 'Tartsátok')} meg a saját numerológia-praxiso{pl('dat', 'tokat')}, novellaelemző-körö{pl('det', 'töket')}, horgoló-kurzuso{pl('dat', 'tokat')}, arcfestő-sarko{pl('dat', 'tokat')}, torokéneklő-koncerte{pl('det', 'teket')}, bújócskázáso{pl('dat', 'tokat')} vagy bármi mást, amit szeretné{pl('l', 'tek')}!

            </p>
						{#if !showActivitiesIdeaEditor && hasAnyNonDeclinedParticipant}
							<button
								type="button"
								class="option participation-option toggle-option text-editor-button"
								class:is-selected={activitiesBySection.activity.trim().length > 0}
								onclick={() => (showActivitiesIdeaEditor = true)}
							>
								<span class="option-icon" aria-hidden="true">✍️</span>
								<span class="option-label">{pl('Szeretnék', 'Szeretnénk')} tevékenységet tartani...</span>
							</button>
						{/if}
						{#if showActivitiesIdeaEditor && hasAnyNonDeclinedParticipant}
							<div
								bind:this={activitiesIdeaEditorElement}
								transition:slide={{ duration: ROLE_NOTES_TRANSITION_MS }}
							>
								<label class="food-field">
									<textarea
										class="fancy-textarea"
										rows="5"
										maxlength="4000"
										placeholder="Mit szeretnél szervezni, milyen helyszínre vagy segítségere lenne szükséged hozzá stb."
										oninput={(event) =>
											updateActivitiesSection(
												'activity',
												(event.currentTarget as HTMLTextAreaElement).value
											)}
										value={activitiesBySection.activity}
									></textarea>
								</label>
							</div>
						{/if}
						{#if showActivitiesIdeaEditor && hasAnyNonDeclinedParticipant}
							<div class="shared-visibility-row">
								<button
									type="button"
									class="others-open-button"
									disabled={hasPendingAttendance}
									onclick={() => openCommunityDialog('community-activities-ideas-dialog')}
								>
									Mit tart más? ({activitiesCommunityRangeLabel})
								</button>
								<p class="shared-visibility-note">👀 Ezt más is látja.</p>
							</div>
						{:else}
							<div class="others-open-row">
								{#if !hasAnyNonDeclinedParticipant}
									<p class="schedule-declined">{declinedMessage}</p>
								{/if}
								<button
									type="button"
									class="others-open-button"
									disabled={hasPendingAttendance}
									onclick={() => openCommunityDialog('community-activities-ideas-dialog')}
								>
									Mit tart más? ({activitiesCommunityRangeLabel})
								</button>
							</div>
						{/if}
						<dialog
							id="community-activities-ideas-dialog"
							class="community-dialog"
							onclick={(event) => {
								if (event.target === event.currentTarget) closeCommunityDialog(event);
							}}
						>
								<div
									class="community-dialog-card"
									ontouchstart={startCardPullToClose}
									ontouchmove={moveCardPullToClose}
									ontouchend={endCardPullToClose}
									ontouchcancel={endCardPullToClose}
								>
									<div
										class="attendance-sheet-handle"
										aria-hidden="true"
										onpointerdown={startCommunityDrag}
										onpointermove={moveCommunityDrag}
										onpointerup={endCommunityDrag}
										onpointercancel={endCommunityDrag}
									></div>
									<div
										class="community-dialog-head"
										onpointerdown={startCommunityDrag}
										onpointermove={moveCommunityDrag}
										onpointerup={endCommunityDrag}
										onpointercancel={endCommunityDrag}
									>
										<h5>Mások tevékenységei</h5>
										<button type="button" class="ghost community-dialog-close" onclick={closeCommunityDialog}>✕</button>
									</div>
									<div class="community-dialog-body">
										<ul class="community-note-list">
											{#if communityActivityNotes.length === 0}<li class="community-note-item"><p class="community-note-text">Még senki nem írt ide.</p></li>{/if}
											{#each communityActivityNotes as note, index (index)}
												<li class="community-note-item">
													<div class="community-note-authors">
														{#each note.authors as author, authorIndex (`activity-idea-author-${index}-${authorIndex}`)}
																													<span class="community-note-author">{author.name}{#if author.attendance === 'talan'}{' '}<span class="community-note-maybe">(talán jön)</span>{/if}</span>
														{/each}
													</div>
													<p class="community-note-text">{note.text}</p>
												</li>
											{/each}
										</ul>
									</div>
								</div>
							</dialog>
					</div>
					<div class={`participation-zone ${activitiesBySection.toolsGames.trim().length > 0 ? 'is-complete' : ''}`}>
						<h4>🧩 Eszközök, játékszerek</h4>
						<p class="role-description">Társasjáték, hangszer, közös plüssállat, kedvenc pattogós labdád, stadionléptékű koncerttechnika, vicces kövek, ilyesmik.</p>
						{#if !showActivitiesToolsEditor && hasAnyNonDeclinedParticipant}
							<button
								type="button"
								class="option participation-option toggle-option text-editor-button"
								class:is-selected={activitiesBySection.toolsGames.trim().length > 0}
								onclick={() => (showActivitiesToolsEditor = true)}
							>
								<span class="option-icon" aria-hidden="true">✍️</span>
								<span class="option-label">{pl('Szeretnék', 'Szeretnénk')} eszközt vagy játékot hozni...</span>
							</button>
						{/if}
						{#if showActivitiesToolsEditor && hasAnyNonDeclinedParticipant}
							<div
								bind:this={activitiesToolsEditorElement}
								transition:slide={{ duration: ROLE_NOTES_TRANSITION_MS }}
							>
								<label class="food-field">
									<textarea
										class="fancy-textarea"
										rows="4"
										maxlength="4000"
										placeholder="Írd le röviden, mit hoznál (pl. játék, hangszer, kellék, technika)."
										oninput={(event) =>
											updateActivitiesSection(
												'toolsGames',
												(event.currentTarget as HTMLTextAreaElement).value
											)}
										value={activitiesBySection.toolsGames}
									></textarea>
								</label>
							</div>
						{/if}
						<input type="hidden" name="activitiesNotes" value={activitiesNotesValue} />
						{#if showActivitiesToolsEditor && hasAnyNonDeclinedParticipant}
							<div class="shared-visibility-row">
									<button
										type="button"
										class="others-open-button"
										disabled={hasPendingAttendance}
										onclick={() => openCommunityDialog('community-activities-tools-dialog')}
									>
										Mit hoz más? ({toolsGamesCommunityRangeLabel})
									</button>
								<p class="shared-visibility-note">👀 Ezt más is látja.</p>
							</div>
						{:else}
							<div class="others-open-row">
								{#if !hasAnyNonDeclinedParticipant}
									<p class="schedule-declined">{declinedMessage}</p>
								{/if}
								<button
									type="button"
									class="others-open-button"
									disabled={hasPendingAttendance}
									onclick={() => openCommunityDialog('community-activities-tools-dialog')}
								>
									Mit hoz más? ({toolsGamesCommunityRangeLabel})
								</button>
							</div>
						{/if}
						<dialog
							id="community-activities-tools-dialog"
							class="community-dialog"
							onclick={(event) => {
								if (event.target === event.currentTarget) closeCommunityDialog(event);
							}}
						>
								<div
									class="community-dialog-card"
									ontouchstart={startCardPullToClose}
									ontouchmove={moveCardPullToClose}
									ontouchend={endCardPullToClose}
									ontouchcancel={endCardPullToClose}
								>
									<div
										class="attendance-sheet-handle"
										aria-hidden="true"
										onpointerdown={startCommunityDrag}
										onpointermove={moveCommunityDrag}
										onpointerup={endCommunityDrag}
										onpointercancel={endCommunityDrag}
									></div>
									<div
										class="community-dialog-head"
										onpointerdown={startCommunityDrag}
										onpointermove={moveCommunityDrag}
										onpointerup={endCommunityDrag}
										onpointercancel={endCommunityDrag}
									>
										<h5>Mások eszközei, játékai</h5>
										<button type="button" class="ghost community-dialog-close" onclick={closeCommunityDialog}>✕</button>
									</div>
									<div class="community-dialog-body">
										<ul class="community-note-list">
											{#if communityToolsGamesNotes.length === 0}<li class="community-note-item"><p class="community-note-text">Még senki nem írt ide.</p></li>{/if}
											{#each communityToolsGamesNotes as note, index (index)}
												<li class="community-note-item">
													<div class="community-note-authors">
														{#each note.authors as author, authorIndex (`activity-tool-author-${index}-${authorIndex}`)}
																													<span class="community-note-author">{author.name}{#if author.attendance === 'talan'}{' '}<span class="community-note-maybe">(talán jön)</span>{/if}</span>
														{/each}
													</div>
													<p class="community-note-text">{note.text}</p>
												</li>
											{/each}
										</ul>
									</div>
								</div>
							</dialog>
					</div>
				</form>
		{/if}
		</section>

		<section class="world-main-section" data-side-anchor="help">
		<h3 class="world-main-heading" class:is-complete={organizingRolesComplete}>Segítség a szervezésben</h3>
		<p>
      Nagy segítség nekem, ha nem kell mindent egyedül kézben tartanom a buli alatt. 
      Ha jelentkezel valamire, attól még nem kell folyamatosan azt csinálnod (főleg, ha van társad is), a lényeg, hogy jól érezd magad,
      és olyat vállalj, ami jól esik. Plusz elég jó lehetőség gyorsan megismerni másokat.
    </p>

		{#if data.user}
			{#each helpRoles as role (role.key)}
				{@const signupEntries = roleSignupEntries(role.key)}
				{@const localCount = rolePeopleCount(role.key)}
				{@const totalCount = roleTotalCount(role.key)}
				<div class="help-role">
					<div class={`participation-zone role-zone ${localCount > 0 ? 'is-complete' : ''}`}>
						<p class="role-description" class:is-complete={localCount > 0}>{role.description}</p>
						{#if people.length > 1}
							<div class="role-question-row">
								<p class="role-question">{role.icon} {role.singleLabel}</p>
								<span
									class="count-bubble"
									class:is-empty={totalCount === 0}
									class:is-active={totalCount > 0}
									class:is-maybe-only={roleMaybeOnly(role.key)}
								>
									{rolePeopleCountText(role.key)}
								</span>
							</div>
							<div class="role-participants-flow">
								{#each people as person (person.key)}
									{#if person.attendance === 'nem'}
										<div class="role-person-item">
											<p class="schedule-declined">❌ {person.name} nem jön</p>
										</div>
									{:else}
										<form
											method="POST"
											action="?/saveHelp"
											use:enhance={autosaveEnhance}
											class="role-person-item"
											onchange={(event) => event.currentTarget.requestSubmit()}
										>
											<input type="hidden" name="role" value={role.key} />
											<input type="hidden" name="participantId" value={person.id} />
											<label
												class="option participation-option toggle-option"
												class:is-selected={person.help[role.key]}
											>
												<input type="checkbox" name="selected" checked={person.help[role.key]} />
												<span class="option-label">{person.name}</span>
												<span class="toggle-check" aria-hidden="true">✓</span>
											</label>
										</form>
									{/if}
								{/each}
							</div>
						{:else}
							{#if people[0]?.attendance === 'nem'}
								<div class="help-row">
									<p class="schedule-declined">{declinedMessage}</p>
									<span
										class="count-bubble"
										class:is-empty={totalCount === 0}
										class:is-active={totalCount > 0}
										class:is-maybe-only={roleMaybeOnly(role.key)}
									>
										{rolePeopleCountText(role.key)}
									</span>
								</div>
							{:else}
								<form
									method="POST"
									action="?/saveHelp"
									use:enhance={autosaveEnhance}
									class="help-row desktop-only"
									onchange={(event) => event.currentTarget.requestSubmit()}
								>
									<input type="hidden" name="role" value={role.key} />
									<input type="hidden" name="participantId" value={people[0].id} />
									<label
										class="option participation-option toggle-option"
										class:is-selected={people[0]?.help[role.key] ?? false}
									>
										<input
											type="checkbox"
											name="selected"
											checked={people[0]?.help[role.key] ?? false}
										/>
										<span class="option-label">{role.icon} {role.singleLabel}</span>
										<span class="toggle-check" aria-hidden="true">✓</span>
									</label>
									<span
										class="count-bubble"
										class:is-empty={totalCount === 0}
										class:is-active={totalCount > 0}
										class:is-maybe-only={roleMaybeOnly(role.key)}
									>
										{rolePeopleCountText(role.key)}
									</span>
								</form>
								<div class="mobile-only">
									<div class="role-question-row">
										<p class="role-question">{role.icon} {role.singleLabel}</p>
										<span
											class="count-bubble"
											class:is-empty={totalCount === 0}
											class:is-active={totalCount > 0}
											class:is-maybe-only={roleMaybeOnly(role.key)}
										>
											{rolePeopleCountText(role.key)}
										</span>
									</div>
									<form
										method="POST"
										action="?/saveHelp"
										use:enhance={autosaveEnhance}
										class="help-row"
										onchange={(event) => event.currentTarget.requestSubmit()}
									>
										<input type="hidden" name="role" value={role.key} />
										<input type="hidden" name="participantId" value={people[0].id} />
										<label
											class="option participation-option toggle-option"
											class:is-selected={people[0]?.help[role.key] ?? false}
										>
											<input
												type="checkbox"
												name="selected"
												checked={people[0]?.help[role.key] ?? false}
											/>
											<span class="option-label">Igen! 🙋</span>
											<span class="toggle-check" aria-hidden="true">✓</span>
										</label>
									</form>
								</div>
							{/if}
						{/if}
						{#if signupEntries.length > 0}
							<div class="others-notes">
								<button
									type="button"
									class="others-notes-toggle"
									aria-expanded={isRoleNotesOpen(role.key)}
									onclick={(event) => toggleRoleNotes(role.key, event.currentTarget as HTMLElement)}
								>
									{roleSignedUpTitle(role.key)}
								</button>
								{#if isRoleNotesOpen(role.key)}
									<ul class="others-notes-list" transition:slide={{ duration: 180 }}>
										{#each signupEntries as signupEntry, index (index)}
											<li class:is-maybe={signupEntry.isMaybe}>{signupEntry.name}</li>
										{/each}
									</ul>
								{/if}
							</div>
						{/if}
					</div>
				</div>
			{/each}
		{:else}
			<p class="placeholder">A meghívólink megnyitása után tudsz itt jelentkezni a szerepekre.</p>
		{/if}
		</section>

		<section class="world-main-section" data-side-anchor="dressup">
		<h3 class="world-main-heading dress-up-heading" class:is-complete={dressUpSectionComplete}>
			<span class="dress-up-heading-text">Öltözködés</span>
			<span class="dress-up-heading-counts" aria-label="Öltözködés jelölések összesen">
				<span class="dress-up-heading-count-item">🧚 {dressUpCountDisplay.beoltozom}</span>
				<span class="dress-up-heading-count-item">🤵 {dressUpCountDisplay.kioltozom}</span>
				<span class="dress-up-heading-count-item">👙 {dressUpCountDisplay.feloltozom}</span>
			</span>
		</h3>
		<p>
      Akárhogy {pl('öltözhetsz', 'öltözhettek')}, ahogy {pl('szeretnél', 'szeretnétek')} (és kényelmes!), de ez egy kiváló alkalom hogy a kukába {pl('dobj', 'dobjatok')} minden szabályt, 
      hogy a szürkeség és a társadalmi konformitás sírva meneküljön {pl('előled', 'előletek')}, és hogy úgy {pl('ragyogj', 'ragyogjatok')}, ahogy csak {pl('Te tudsz', 'Ti tudtok')}!<br>
      Szuperhősjelmez? Ellenkező nemű nagyszülő ruhái? Kedvenc perzsa viselet a Szászánida-korszakból (Kr. u. 224-651)? Nadrág a fejen? Minden szabad, amíg takar annyit, mint egy fürdőruha (közös megegyezéssel ehhez a feltételhez sem ragaszkodom).
    </p>
		{#if isParticipationDeclinedForAll}
			<p class="schedule-declined">{declinedMessage}</p>
		{:else}
			<form method="POST" action="?/saveDressUp" use:enhance={autosaveEnhance} bind:this={dressUpFormElement}>
				<input type="hidden" name="dressUpChoices" value={dressUpChoicesValue} />
				<div class="rules-accept-row dress-up-buttons">
					<button
						type="button"
						class="option participation-option toggle-option soft-choice-button"
						class:is-selected={dressUpChoices.beoltozom}
						aria-pressed={dressUpChoices.beoltozom}
						onclick={() => toggleDressUpChoice('beoltozom')}
					>
						<span class="option-label">{pl('Beöltözöm', 'Beöltözünk')} 🧚</span>
						<span class="toggle-check" aria-hidden="true">✓</span>
					</button>
					<button
						type="button"
						class="option participation-option toggle-option soft-choice-button"
						class:is-selected={dressUpChoices.kioltozom}
						aria-pressed={dressUpChoices.kioltozom}
						onclick={() => toggleDressUpChoice('kioltozom')}
					>
						<span class="option-label">{pl('Kiöltözöm', 'Kiöltözünk')} 🤵</span>
						<span class="toggle-check" aria-hidden="true">✓</span>
					</button>
					<button
						type="button"
						class="option participation-option toggle-option soft-choice-button"
						class:is-selected={dressUpChoices.feloltozom}
						aria-pressed={dressUpChoices.feloltozom}
						onclick={() => toggleDressUpChoice('feloltozom')}
					>
						<span class="option-label">{pl('Felöltözöm', 'Felöltözünk')} 👙</span>
						<span class="toggle-check" aria-hidden="true">✓</span>
					</button>
				</div>
			</form>
		{/if}
		</section>

		<section class="world-main-section" data-side-anchor="film">
		<h3 class="world-main-heading" class:is-complete={filmRolesComplete}>Közös filmforgatás</h3>
		<p>
      Szerintem vicces lenne, ha forgatnánk egy filmet, amiben mindenki (aki nem fél sztár lenni hamarosan) szerepel.
      Ehhez szükség lenne lelkes filmkészítő humánokra.
    </p>

		{#if data.user}
			{#each filmRoles as role (role.key)}
				{@const signupEntries = roleSignupEntries(role.key)}
				{@const localCount = rolePeopleCount(role.key)}
				{@const totalCount = roleTotalCount(role.key)}
				<div class="help-role">
					<div class={`participation-zone role-zone ${localCount > 0 ? 'is-complete' : ''}`}>
						<p class="role-description" class:is-complete={localCount > 0}>{role.description}</p>
						{#if people.length > 1}
							<div class="role-question-row">
								<p class="role-question">{role.icon} {role.singleLabel}</p>
								<span
									class="count-bubble"
									class:is-empty={totalCount === 0}
									class:is-active={totalCount > 0}
									class:is-maybe-only={roleMaybeOnly(role.key)}
								>
									{rolePeopleCountText(role.key)}
								</span>
							</div>
							<div class="role-participants-flow">
								{#each people as person (person.key)}
									{#if person.attendance === 'nem'}
										<div class="role-person-item">
											<p class="schedule-declined">❌ {person.name} nem jön</p>
										</div>
									{:else}
										<form
											method="POST"
											action="?/saveHelp"
											use:enhance={autosaveEnhance}
											class="role-person-item"
											onchange={(event) => event.currentTarget.requestSubmit()}
										>
											<input type="hidden" name="role" value={role.key} />
											<input type="hidden" name="participantId" value={person.id} />
											<label
												class="option participation-option toggle-option"
												class:is-selected={person.help[role.key]}
											>
												<input type="checkbox" name="selected" checked={person.help[role.key]} />
												<span class="option-label">{person.name}</span>
												<span class="toggle-check" aria-hidden="true">✓</span>
											</label>
										</form>
									{/if}
								{/each}
							</div>
						{:else}
							{#if people[0]?.attendance === 'nem'}
								<div class="help-row">
									<p class="schedule-declined">{declinedMessage}</p>
									<span
										class="count-bubble"
										class:is-empty={totalCount === 0}
										class:is-active={totalCount > 0}
										class:is-maybe-only={roleMaybeOnly(role.key)}
									>
										{rolePeopleCountText(role.key)}
									</span>
								</div>
							{:else}
								<form
									method="POST"
									action="?/saveHelp"
									use:enhance={autosaveEnhance}
									class="help-row desktop-only"
									onchange={(event) => event.currentTarget.requestSubmit()}
								>
									<input type="hidden" name="role" value={role.key} />
									<input type="hidden" name="participantId" value={people[0].id} />
									<label
										class="option participation-option toggle-option"
										class:is-selected={people[0]?.help[role.key] ?? false}
									>
										<input
											type="checkbox"
											name="selected"
											checked={people[0]?.help[role.key] ?? false}
										/>
										<span class="option-label">{role.icon} {role.singleLabel}</span>
										<span class="toggle-check" aria-hidden="true">✓</span>
									</label>
									<span
										class="count-bubble"
										class:is-empty={totalCount === 0}
										class:is-active={totalCount > 0}
										class:is-maybe-only={roleMaybeOnly(role.key)}
									>
										{rolePeopleCountText(role.key)}
									</span>
								</form>
								<div class="mobile-only">
									<div class="role-question-row">
										<p class="role-question">{role.icon} {role.singleLabel}</p>
										<span
											class="count-bubble"
											class:is-empty={totalCount === 0}
											class:is-active={totalCount > 0}
											class:is-maybe-only={roleMaybeOnly(role.key)}
										>
											{rolePeopleCountText(role.key)}
										</span>
									</div>
									<form
										method="POST"
										action="?/saveHelp"
										use:enhance={autosaveEnhance}
										class="help-row"
										onchange={(event) => event.currentTarget.requestSubmit()}
									>
										<input type="hidden" name="role" value={role.key} />
										<input type="hidden" name="participantId" value={people[0].id} />
										<label
											class="option participation-option toggle-option"
											class:is-selected={people[0]?.help[role.key] ?? false}
										>
											<input
												type="checkbox"
												name="selected"
												checked={people[0]?.help[role.key] ?? false}
											/>
											<span class="option-label">Igen! 🙋</span>
											<span class="toggle-check" aria-hidden="true">✓</span>
										</label>
									</form>
								</div>
							{/if}
						{/if}
						{#if signupEntries.length > 0}
							<div class="others-notes">
								<button
									type="button"
									class="others-notes-toggle"
									aria-expanded={isRoleNotesOpen(role.key)}
									onclick={(event) => toggleRoleNotes(role.key, event.currentTarget as HTMLElement)}
								>
									{roleSignedUpTitle(role.key)}
								</button>
								{#if isRoleNotesOpen(role.key)}
									<ul class="others-notes-list" transition:slide={{ duration: 180 }}>
										{#each signupEntries as signupEntry, index (index)}
											<li class:is-maybe={signupEntry.isMaybe}>{signupEntry.name}</li>
										{/each}
									</ul>
								{/if}
							</div>
						{/if}
					</div>
				</div>
			{/each}
		{:else}
			<p class="placeholder">A meghívólink megnyitása után tudsz itt jelentkezni.</p>
		{/if}
		</section>
	</section>

	<section class="content content--gift" data-attendance-guard data-side-anchor="gift">
		<div class="gift-label">
			<h2>Ajándék</h2>
			<p>
				Nem várok senkitől ajándékot, de ha valamit a {pl('szívedből szeretnél', 'szívetekből szeretnétek')} adni, akkor örömmel elfogadom.
			</p>
			<p class="gift-love-note">Például ezt a gombot akárhányszor {pl('megnyomhatod', 'megnyomhatjátok')}:</p>
			<form method="POST" action="?/saveLoveTap" use:enhance={loveTapEnhance} class="rules-accept-row">
				<button
					type="submit"
					class="option participation-option soft-choice-button love-tap-button"
					class:burst-a={loveTapBurstPhase === 'a'}
					class:burst-b={loveTapBurstPhase === 'b'}
				>
					<span class="option-label">{pl('Szeretlek', 'Szeretünk')} 🥰</span>
				</button>
			</form>
			<p class="gift-love-count">Eddig {loveTapCount} alkalommal nyomták meg.</p>
		</div>
	</section>

	<section class="content content--important" data-attendance-guard data-side-anchor="rules">
		<h2 class="important-heading"><span class="important-mark" aria-hidden="true">❗</span>Fontos tudnivalók és szabályok</h2>
		<ul>
			<li>Nem fogyasztunk alkoholt és kábítószereket.</li>
			<li>Este 10 óra után nem használjuk a fenti teraszt, és nem hangoskodunk a fenti részen (lent nyugodtan lehet, ha akarunk még).</li>
			<li>Lesz kijelölt pihenős rész (lehet változik menet közben), azt meghagyjuk azoknak, akik el szeretnének vonulni az esemény közben.</li>
      <li>Nincs semmiféle pénzbeli költsége a részvételnek.</li>
      <li>Szépen bánunk a helyszínnel és egymás hozott tárgyaival.</li>
      <li>Tiszteletben tartjuk mások és a magunk határait, és elfogadjuk mások különbözőségét.</li>
		</ul>
		{#if isParticipationDeclinedForAll}
			<p class="schedule-declined">{declinedMessage}</p>
		{:else}
			<form method="POST" action="?/saveRulesAcceptance" use:enhance={autosaveEnhance} bind:this={rulesFormElement}>
				<input type="hidden" name="accepted" value={rulesAccepted ? '1' : '0'} />
				<div class="rules-accept-row">
					<button
						type="button"
						class="option participation-option toggle-option soft-choice-button"
						class:is-selected={rulesAccepted}
						aria-pressed={rulesAccepted}
						onclick={toggleRulesAccepted}
					>
						<span class="option-label">{pl('Elolvastam és elfogadom', 'Elolvastuk és elfogadjuk')} 😇</span>
						<span class="toggle-check" aria-hidden="true">✓</span>
					</button>
				</div>
			</form>
		{/if}
	</section>

	{#if showMobileSidePics}
		<section class="content mobile-side-pics-card">
			<h2>Vidám képek</h2>
			<div class="mobile-side-pics-list" aria-hidden="true">
				{#each sidePicCards as pic (pic.id)}
					<figure class="mobile-side-pic" style:--pic-rotate={pic.rotate} style:--pic-nudge={pic.nudge}>
						<img src={pic.url} alt="" loading="eager" decoding="async" fetchpriority="low" />
					</figure>
				{/each}
			</div>
		</section>
	{/if}

</main>

<dialog
	class="community-dialog attendance-required-dialog"
	bind:this={attendanceRequiredDialogElement}
	onclick={onAttendanceDialogClick}
>
	<div
		class="community-dialog-card"
		bind:this={attendanceDialogCardElement}
		ontouchstart={startCardPullToClose}
		ontouchmove={moveCardPullToClose}
		ontouchend={endCardPullToClose}
		ontouchcancel={endCardPullToClose}
	>
		<div
			class="attendance-sheet-handle"
			aria-hidden="true"
			onpointerdown={startAttendanceDrag}
			onpointermove={moveAttendanceDrag}
			onpointerup={endAttendanceDrag}
			onpointercancel={endAttendanceDrag}
		></div>
		<div
			class="community-dialog-head"
			onpointerdown={startAttendanceDrag}
			onpointermove={moveAttendanceDrag}
			onpointerup={endAttendanceDrag}
			onpointercancel={endAttendanceDrag}
		>
			<h5>Először jelezd a részvételt</h5>
			<button type="button" class="ghost community-dialog-close" onclick={closeCommunityDialog}>✕</button>
		</div>
		<div class="community-dialog-body">
			<p class="attendance-required-note">
				{isSingleInvite
					? 'Kérlek először add meg, hogy jössz-e az eseményre. Amíg ez nincs kitöltve, a többi mező nem használható.'
					: 'Kérlek először adjátok meg, hogy jöttök-e az eseményre. Amíg ez nincs kitöltve, a többi mező nem használható.'}
			</p>
			{#if isSingleInvite}
				{#if soloPerson && soloPerson.attendance === null}
					<div class="person participation-zone">
						<form
							method="POST"
							action="?/saveAttendance"
							use:enhance={autosaveEnhance}
							class="person-attendance"
							onchange={submitOnChange}
						>
							<input type="hidden" name="participantId" value={soloPerson.id} />
							<fieldset>
								<legend class="visually-hidden">Részvétel</legend>
								{@render triStateChoices('attendance', soloPerson.attendance, (value) => setLocalAttendance(soloPerson.id, value))}
							</fieldset>
						</form>
					</div>
				{/if}
			{:else if peopleWithPendingAttendance.length > 0}
				{#each peopleWithPendingAttendance as person (person.id)}
					<div class="person participation-zone">
						<p class="sleepover-name">{person.name}</p>
						<form
							method="POST"
							action="?/saveAttendance"
							use:enhance={autosaveEnhance}
							class="person-attendance"
							onchange={submitOnChange}
						>
							<input type="hidden" name="participantId" value={person.id} />
							<fieldset>
								<legend class="visually-hidden">{person.name} részvétele</legend>
								{@render triStateChoices('attendance', person.attendance, (value) => setLocalAttendance(person.id, value))}
							</fieldset>
						</form>
					</div>
				{/each}
			{/if}
		</div>
	</div>
</dialog>

{#snippet triStateChoices(name: string, current: string | null, onSelect: ((value: string) => void) | null = null, igenLabel: string = 'Igen')}
	{#each attendanceOptions as option (option.value)}
		<label
			class={`option participation-option option--${option.value}`}
			class:is-selected={current === option.value}
		>
			<input
				type="radio"
				name={name}
				value={option.value}
				checked={current === option.value}
				onchange={() => onSelect?.(option.value)}
			/>
			<span class="option-icon" aria-hidden="true">{option.icon}</span>
			<span class="option-label">{option.value === 'igen' ? igenLabel : option.label}</span>
		</label>
	{/each}
{/snippet}

<style>
	:global(body.dialog-open) {
		overflow: hidden;
		touch-action: none;
		overscroll-behavior: none;
		scrollbar-width: none;
	}

	:global(html.dialog-open) {
		overflow: hidden;
		touch-action: none;
		overscroll-behavior: none;
		scrollbar-width: none;
	}

	:global(html.dialog-open::-webkit-scrollbar),
	:global(body.dialog-open::-webkit-scrollbar) {
		display: none;
		width: 0;
		height: 0;
	}

	:global(body:has(.cover-sound-prompt)),
	:global(html:has(.cover-sound-prompt)) {
		overflow: hidden;
		scrollbar-width: none;
	}

	:global(body:has(.cover-sound-prompt)::-webkit-scrollbar),
	:global(html:has(.cover-sound-prompt)::-webkit-scrollbar) {
		display: none;
		width: 0;
		height: 0;
	}

	:global(html),
	:global(body) {
		overflow-x: hidden;
		overflow-x: clip;
	}

	:global(a),
	:global(button),
	:global(input),
	:global(label),
	:global(select),
	:global(textarea),
	:global([role='button']) {
		-webkit-tap-highlight-color: transparent;
	}

	:global(body) {
		margin: 0;
		min-height: 100%;
		background-color: transparent;
		-webkit-tap-highlight-color: transparent;
		/* Korábbi gradiens háttér:
		background:
			radial-gradient(circle at 10% 10%, #f8d7ff 0%, transparent 35%),
			radial-gradient(circle at 90% 20%, #c9f2ff 0%, transparent 30%),
			linear-gradient(180deg, #fff7fb 0%, #f7fbff 100%);
		*/
		background-image:
			linear-gradient(180deg, rgb(254 236 246 / 0) 80svh, rgb(254 236 246 / 0.75) 130svh),
			url('../lib/assets/cover-bg.jpg');
		background-position: 0 0, center;
		background-size: 100% 100%, cover;
		background-repeat: no-repeat;
		background-attachment: scroll, fixed;
		/* Cover-bg kép háttér (próba után visszaállítva):
		background: #fff7fb url('../lib/assets/cover-bg.jpg') center / cover no-repeat fixed;
		*/
		font-family: 'Nunito', 'Segoe UI', sans-serif;
	}

	main {
		position: relative;
		z-index: 1;
		max-width: 40rem;
		margin: 0 auto;
		padding: 0 1rem 1rem;
		line-height: 1.6;
	}

	@media (min-width: 1024px) {
		.side-pics-layer {
			position: absolute;
			inset: 0;
			display: block;
			pointer-events: none;
			z-index: 0;
			overflow: visible;
		}

		.side-pic {
			position: absolute;
			top: var(--pic-top);
			width: auto;
			padding: 0.48rem;
			margin: 0;
			border: 1px solid #e8d8ff;
			border-radius: 0.25rem;
			background: #fff;
			box-shadow: 0 10px 24px rgb(124 58 237 / 0.16);
			transform: translateY(0) rotate(var(--pic-rotate));
			opacity: 1;
			content-visibility: auto;
		}

		.side-pic.is-anchor-centered {
			transform: translateY(-50%) rotate(var(--pic-rotate));
		}

		.side-pic img {
			display: block;
			width: auto;
			max-width: min(var(--pic-w), calc((100vw - 42rem) / 2 - 2.8rem));
			height: auto;
			border-radius: 0.1rem;
		}

		.side-pic--left {
			left: min(-0.75rem, calc((100vw - 42rem) / -4 - var(--pic-w) / 2 + var(--pic-nudge)));
		}

		.side-pic--right {
			right: min(-0.75rem, calc((100vw - 42rem) / -4 - var(--pic-w) / 2 + var(--pic-nudge)));
		}

		.cover-side-collage {
			position: absolute;
			top: 0;
			left: 50%;
			width: 100vw;
			height: 100svh;
			pointer-events: none;
			z-index: 0;
			overflow: clip;
			transform: translateX(-50%);
			-webkit-mask-image: linear-gradient(to right, #000 calc(50% - 20rem), transparent calc(50% - 20rem), transparent calc(50% + 20rem), #000 calc(50% + 20rem));
			mask-image: linear-gradient(to right, #000 calc(50% - 20rem), transparent calc(50% - 20rem), transparent calc(50% + 20rem), #000 calc(50% + 20rem));
		}

		.cover-video-side-pic {
			position: absolute;
			top: var(--pic-top);
			width: auto;
			padding: 0.48rem;
			margin: 0;
			border: 1px solid #e8d8ff;
			border-radius: 0.25rem;
			background: #fff;
			box-shadow: 0 10px 24px rgb(124 58 237 / 0.16);
			transform: rotate(var(--pic-rotate));
			opacity: 1;
			content-visibility: auto;
		}

		.cover-video-side-pic img {
			display: block;
			width: auto;
			max-width: min(calc(var(--pic-w) * 1.42), calc((100vw - 42rem) / 2 + 4.4rem));
			height: auto;
			border-radius: 0.1rem;
		}

		.cover-video-side-pic--left {
			--cover-lane: max(calc((100vw - 42rem) / 2), 0px);
			--cover-target: calc(var(--cover-lane) - var(--pic-w) + 0.35rem + var(--pic-nudge));
			left: clamp(-1.75rem, var(--cover-target), 9rem);
		}

		.cover-video-side-pic--right {
			--cover-lane: max(calc((100vw - 42rem) / 2), 0px);
			--cover-target: calc(var(--cover-lane) - var(--pic-w) + 0.35rem + var(--pic-nudge));
			right: clamp(-1.75rem, var(--cover-target), 9rem);
		}

		.cover-ambient {
			position: absolute;
			top: 0;
			left: 50%;
			width: 100vw;
			height: 100svh;
			pointer-events: none;
			z-index: 0;
			overflow: hidden;
			transform: translateX(-50%);
		}

		.cover-ambient-layer {
			position: absolute;
			inset: -8%;
			will-change: transform, opacity;
			animation: cover-ambient-drift 16s ease-in-out infinite alternate;
		}

		.cover-ambient-layer--a {
			background:
				radial-gradient(82% 72% at -8% 22%, rgb(167 139 250 / 0.34), transparent 68%),
				radial-gradient(76% 68% at 108% 74%, rgb(129 140 248 / 0.32), transparent 67%);
			animation-duration: 17s;
		}

		.cover-ambient-layer--b {
			background:
				radial-gradient(64% 58% at 5% 80%, rgb(56 189 248 / 0.2), transparent 72%),
				radial-gradient(68% 60% at 94% 24%, rgb(216 180 254 / 0.24), transparent 71%);
			mix-blend-mode: soft-light;
			animation-duration: 21s;
			animation-delay: -5s;
		}

		.cover-ambient-layer--c {
			inset: 0;
			background:
				linear-gradient(
					90deg,
					rgb(255 255 255 / 0.18) 0%,
					transparent 18%,
					transparent 82%,
					rgb(255 255 255 / 0.18) 100%
				);
			animation-duration: 24s;
			animation-delay: -9s;
		}

		@keyframes cover-ambient-drift {
			0% {
				transform: translate3d(-1.6%, -0.8%, 0) scale(1);
			}
			100% {
				transform: translate3d(1.6%, 0.8%, 0) scale(1.03);
			}
		}

		.cover-snow {
			position: absolute;
			top: 0;
			left: 50%;
			width: 100vw;
			height: 100svh;
			pointer-events: none;
			z-index: 0;
			overflow: hidden;
			transform: translateX(-50%);
		}

		.cover-snowflake {
			position: absolute;
			top: -8%;
			left: var(--snow-x);
			width: var(--snow-size);
			aspect-ratio: 1;
			border-radius: 999px;
			background: rgb(255 255 255 / 0.9);
			opacity: var(--snow-opacity);
			filter: blur(0.2px);
			will-change: transform;
			animation: cover-snowfall var(--snow-duration) linear infinite;
			animation-delay: var(--snow-delay);
		}

		@keyframes cover-snowfall {
			0% {
				transform: translate3d(0, -6%, 0);
			}
			100% {
				transform: translate3d(var(--snow-drift), 118svh, 0);
			}
		}

		.cover-side-collage-pic {
			position: absolute;
			top: var(--pic-top);
			width: auto;
			padding: 0.32rem;
			margin: 0;
			border: 1px solid #e8d8ff;
			border-radius: 0.2rem;
			background: #fff;
			box-shadow: 0 10px 24px rgb(124 58 237 / 0.14);
			transform: translate(var(--pic-x), var(--pic-y)) rotate(var(--pic-rotate));
			opacity: 1;
			filter: brightness(var(--pic-brightness)) saturate(0.78) contrast(0.9);
			z-index: 1;
		}

		.cover-side-collage-pic img {
			display: block;
			width: auto;
			max-width: min(calc(var(--pic-w) * 1.08), calc((100vw - 42rem) / 2 - 1.2rem));
			height: auto;
			border-radius: 0.08rem;
		}

		.cover-side-collage-pic--left {
			--side-lane-w: max(calc((100vw - 42rem) / 2), 0px);
			--side-travel: max(calc(var(--side-lane-w) - var(--pic-w) * 0.42), 0px);
			left: calc(var(--side-travel) * var(--pic-lane) + var(--pic-nudge) - var(--pic-overlap));
		}

		.cover-side-collage-pic--right {
			--side-lane-w: max(calc((100vw - 42rem) / 2), 0px);
			--side-travel: max(calc(var(--side-lane-w) - var(--pic-w) * 0.42), 0px);
			right: calc(var(--side-travel) * var(--pic-lane) + var(--pic-nudge) - var(--pic-overlap));
		}

		.section-pics {
			display: flex;
			flex-wrap: wrap;
			gap: 0.5rem;
			margin: 0.5rem 0 0.65rem;
		}

		.section-pic {
			width: min(var(--pic-w), 11rem);
			padding: 0.32rem;
			margin: 0;
			border: 1px solid #e8d8ff;
			border-radius: 0.2rem;
			background: #fff;
			box-shadow: 0 6px 16px rgb(124 58 237 / 0.14);
			transform: rotate(calc(var(--pic-rotate) * 0.65));
		}

		.section-pic img {
			display: block;
			width: 100%;
			height: auto;
			border-radius: 0.08rem;
		}
	}

	.mobile-side-pics-card {
		display: none;
	}

	@media (max-width: 1023px) {
		.mobile-side-pics-card {
			display: block;
			overflow: hidden;
		}

		.mobile-side-pics-list {
			display: grid;
			gap: 0.9rem;
			margin-top: 0.6rem;
			padding: 0.1rem 0.3rem 0.35rem;
		}

		.mobile-side-pic {
			margin: 0 auto;
			width: min(calc(100% - 1rem), 22.4rem);
			padding: 0.45rem;
			border: 1px solid #e8d8ff;
			border-radius: 0.25rem;
			background: #fff;
			box-shadow: 0 10px 24px rgb(124 58 237 / 0.14);
			transform: rotate(var(--pic-rotate)) translateX(clamp(-0.45rem, var(--pic-nudge), 0.45rem));
			transform-origin: center;
		}

		.mobile-side-pic img {
			display: block;
			width: 100%;
			height: auto;
			border-radius: 0.1rem;
		}
	}

	section {
		margin-top: 1.5rem;
	}

	h1 {
		font-size: clamp(1.5rem, 4vw, 2rem);
		margin: 0.5rem 0;
	}

	h2 {
		font-size: 1.25rem;
		margin: 0 0 0.5rem;
	}

	button {
		user-select: none;
		-webkit-user-select: none;
	}

	.rsvp {
		position: relative;
		z-index: 1;
		margin-top: 0;
		padding: 0 1rem 1rem;
	}

	.rsvp-card {
		margin: calc(-1rem + 1px) -1rem 0;
		padding: calc(1rem - 1px) 1rem 1rem;
		border: none;
		border-radius: 0 0 1rem 1rem;
		background: #fff;
		box-shadow: 0 12px 30px rgb(124 58 237 / 0.12);
	}

	.cover-title-anchor {
		position: sticky;
		top: 0;
		height: 0;
		z-index: 3;
		pointer-events: none;
		will-change: transform;
	}

	.cover-video {
		position: sticky;
		top: 0;
		z-index: 0;
		width: calc(100% + 2rem);
		margin: 0 -1rem calc(1rem - 1px);
		border-radius: 0;
		background: #000;
		overflow: hidden;
		isolation: isolate;
		will-change: transform;
	}

	.cover-content {
		position: relative;
		z-index: 1;
		margin: -1px -1rem 0;
		padding: 0.5rem 1rem 0 1rem;
		background: #fff;
	}

	.cover-video video {
		display: block;
		width: 100%;
		max-height: 100vh;
		max-height: 100svh;
		aspect-ratio: 9 / 16;
		object-fit: cover;
		border-radius: inherit;
		background: #000;
		transform-origin: 50% 62%;
		will-change: transform;
	}

	@media (min-width: 701px) {
		.cover-title-anchor .cover-overlay {
			padding-left: 2.5rem;
		}

		.cover-video {
			height: 100svh;
			margin-top: -1px;
			background: transparent;
		}

		.cover-video-frame {
			position: absolute;
			inset: 0;
			overflow: hidden;
			/* Oldalsó feather: a felső 80%-on végig 1rem széles, az alsó 20%-on fokozatosan 0-ra vékonyodik */
			-webkit-mask-image: linear-gradient(to right, transparent 0, #000 1rem), linear-gradient(to left, transparent 0, #000 1rem), linear-gradient(to bottom right, transparent 0%, #000 50%), linear-gradient(to bottom left, transparent 0%, #000 50%), linear-gradient(#000, #000);
			mask-image: linear-gradient(to right, transparent 0, #000 1rem), linear-gradient(to left, transparent 0, #000 1rem), linear-gradient(to bottom right, transparent 0%, #000 50%), linear-gradient(to bottom left, transparent 0%, #000 50%), linear-gradient(#000, #000);
			-webkit-mask-size: 1rem 80%, 1rem 80%, 1rem 20%, 1rem 20%, calc(100% - 2rem) 100%;
			mask-size: 1rem 80%, 1rem 80%, 1rem 20%, 1rem 20%, calc(100% - 2rem) 100%;
			-webkit-mask-position: left top, right top, left bottom, right bottom, center top;
			mask-position: left top, right top, left bottom, right bottom, center top;
			-webkit-mask-repeat: no-repeat;
			mask-repeat: no-repeat;
		}

		/* Fehér csík a videó alja és a kártya teteje között, hogy görgetéskor ne nyíljon sötét rés */
		.rsvp-card {
			position: relative;
		}

		.rsvp-card::before {
			content: '';
			position: absolute;
			left: 0;
			right: 0;
			bottom: 100%;
			height: 0.5rem;
			background: #fff;
			pointer-events: none;
		}
    
    .rsvp-card .intro-subtext {
      padding-top: 0;
      margin-top: -1rem;
    }

		/* A hangerőgomb a fehér overlay (12svh) fölé kerül */
		.cover-content .cover-video-sound {
			top: calc(-12svh - 3.25rem);
		}

		.cover-video::after {
			content: '';
			position: absolute;
			left: 0;
			right: 0;
			bottom: 0;
			height: 12%;
			/* Simított (ease-in-out) átmenet, hogy ne legyen éles törés a halvány részen */
			background: linear-gradient(
				to bottom,
				rgb(255 255 255 / 0) 0%,
				rgb(255 255 255 / 0.03) 10%,
				rgb(255 255 255 / 0.1) 20%,
				rgb(255 255 255 / 0.22) 30%,
				rgb(255 255 255 / 0.35) 40%,
				rgb(255 255 255 / 0.5) 50%,
				rgb(255 255 255 / 0.65) 60%,
				rgb(255 255 255 / 0.78) 70%,
				rgb(255 255 255 / 0.9) 80%,
				rgb(255 255 255 / 0.97) 90%,
				#fff 100%
			);
			pointer-events: none;
		}

		.cover-video video {
			background: transparent;
			height: 100%;
			max-height: none;
		}
	}

	.cover-overlay {
		position: absolute;
		top: 0;
		left: -1rem;
		right: -1rem;
		padding: 1rem 3.5rem 3rem 1rem;
		border-radius: 0;
		background: linear-gradient(
			rgb(0 0 0 / 0.8) 0%,
			rgb(0 0 0 / 0.55) 60%,
			rgb(0 0 0 / 0) 100%
		);
		color: #fff;
		text-shadow: 0 1px 4px rgb(0 0 0 / 0.6);
		will-change: transform;
	}


	.cover-overlay h1 {
		color: #fff;
	}

	.cover-overlay .intro-text {
		color: #fff;
	}

	.cover-overlay .intro-details {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1rem;
		margin: 0.25rem 0 0;
		font-weight: 600;
	}

	.cover-scroll-hint {
		position: absolute;
		top: -2.35rem;
		left: 50%;
		transform: translateX(-50%);
		filter: drop-shadow(0 1px 3px rgb(0 0 0 / 0.6));
		pointer-events: none;
		opacity: 0.56;
		transition: opacity 0.2s;
	}

	.cover-scroll-hint-hidden {
		opacity: 0;
	}

	.cover-scroll-hint svg {
		display: block;
		fill: none;
		stroke: #fff;
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.cover-video-sound {
		position: absolute;
		top: -4.5rem;
		right: 0.9rem;
		width: 3.6rem;
		height: 4rem;
		padding: 0;
		border: none;
		border-radius: 0;
		background: transparent;
		color: #fff;
		opacity: 0.72;
		display: grid;
		place-items: center;
		cursor: pointer;
	}

	.cover-video-sound-icon {
		width: 2.05rem;
		height: 2.25rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.9;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.cover-video-sound-mute {
		stroke-width: 2.4;
	}

	.cover-music {
		display: none;
		position: fixed;
		top: 1rem;
		left: 1rem;
		z-index: 50;
		align-items: center;
		gap: 0;
		padding: 0.2rem 0.8rem 0.2rem 0.2rem;
		border: none;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.85);
		backdrop-filter: blur(8px);
		box-shadow: 0 4px 14px rgb(71 85 105 / 0.16);
		cursor: pointer;
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 0.25s,
			background-color 0.3s,
			box-shadow 0.3s;
	}

	.cover-music.is-visible {
		opacity: 1;
		pointer-events: auto;
	}

	.cover-music.is-visible:not(:hover) {
		background: rgb(255 255 255 / 0.3);
		box-shadow: none;
	}

	.cover-music-icon {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		font-size: 1.1rem;
		line-height: 1;
		transition: opacity 0.3s;
	}

	.cover-music-emoji {
		grid-area: 1 / 1;
		opacity: 0;
		transform: scale(0.6);
		transition:
			opacity 0.3s,
			transform 0.3s;
	}

	.cover-music-emoji.is-active {
		opacity: 1;
		transform: scale(1);
	}

	.cover-music:not(:hover) .cover-music-icon {
		opacity: 0.5;
	}

	.cover-music-wave {
		width: 7.8rem;
		height: 2.6rem;
		overflow: hidden;
		fill: none;
		stroke: #475569;
		stroke-linecap: round;
		opacity: 0.7;
		-webkit-mask-image: linear-gradient(to right, transparent 0%, #000 20%, #000 50%, transparent 100%);
		mask-image: linear-gradient(to right, transparent 0%, #000 20%, #000 50%, transparent 100%);
		transition: opacity 0.3s;
	}

	.cover-music.is-on .cover-music-wave {
		opacity: 1;
	}

	.cover-music-waves {
		transform-box: view-box;
		transform-origin: 60px 20px;
		transition: transform 0.4s ease;
	}

	.cover-music:not(.is-on) .cover-music-waves {
		transform: scaleY(0);
	}

	.cover-music-wave path {
		animation: cover-wave-flow var(--dur) linear var(--delay) infinite;
	}

	.cover-music-flat {
		fill: none;
		stroke: #475569;
		stroke-width: 1.5;
		opacity: 0;
		transition: opacity 0.4s ease;
	}

	.cover-music:not(.is-on) .cover-music-flat {
		opacity: 1;
	}

	@keyframes cover-wave-flow {
		from {
			transform: translateX(-24px);
		}
		to {
			transform: translateX(0);
		}
	}

	@media (min-width: 1024px) {
		.cover-music {
			display: flex;
		}
	}

	.cover-video-play {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: 4.5rem;
		height: 4.5rem;
		padding: 0 0 0 0.3rem;
		border: none;
		border-radius: 50%;
		background: rgb(0 0 0 / 0.6);
		color: #fff;
		font-size: 2rem;
		line-height: 1;
		cursor: pointer;
	}

	.cover-poster {
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		border-radius: inherit;
		transform-origin: 50% 62%;
		pointer-events: none;
	}

	.cover-sound-loading {
		background: #0f0a1e;
		touch-action: none;
		overscroll-behavior: none;
		overflow: hidden;
	}

	.cover-sound-spinner {
		width: 2.5rem;
		height: 2.5rem;
		border: 3px solid rgb(255 255 255 / 0.25);
		border-top-color: #fff;
		border-radius: 50%;
		animation: cover-sound-spin 0.8s linear infinite;
	}

	.cover-video-spinner {
		position: absolute;
		top: 50%;
		left: 50%;
		width: 2.5rem;
		height: 2.5rem;
		margin: -1.25rem 0 0 -1.25rem;
		border: 3px solid rgb(255 255 255 / 0.25);
		border-top-color: #fff;
		border-radius: 50%;
		animation: cover-sound-spin 0.8s linear infinite;
		pointer-events: none;
	}

	@keyframes cover-sound-spin {
		to {
			transform: rotate(360deg);
		}
	}

	.cover-sound-prompt {
		position: fixed;
		inset: 0;
		z-index: 1000;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100vw;
		height: 100vh;
		height: 100dvh;
		padding: max(1rem, env(safe-area-inset-top)) max(1rem, env(safe-area-inset-right))
			max(1rem, env(safe-area-inset-bottom)) max(1rem, env(safe-area-inset-left));
		box-sizing: border-box;
		background: #0f0a1e;
		overscroll-behavior: contain;
		touch-action: none;
		overflow: hidden;
	}

	.cover-sound-card {
		max-width: 22rem;
		padding: 1.5rem;
		border-radius: 1rem;
		background: #fff;
		text-align: center;
	}

	.cover-sound-card h2 {
		margin: 0 0 1rem;
		color: #4c1d95;
	}

	.cover-sound-actions {
		display: flex;
		gap: 0.75rem;
		justify-content: center;
	}

	.cover-sound-actions button {
		padding: 0.6rem 1.4rem;
		border: none;
		border-radius: 999px;
		font-weight: 600;
		cursor: pointer;
	}

	.cover-sound-yes {
		background: #7c3aed;
		color: #fff;
	}

	.cover-sound-no {
		background: #ede9fe;
		color: #4c1d95;
	}

	.intro-text {
		margin: 0.2rem 0 0.35rem;
		color: #4c1d95;
		font-weight: 600;
	}

	.intro-subtext {
		margin: 0 0 0.9rem;
		padding: 0.75rem 0 0;
		color: #5b4b8a;
		font-size: 0.95rem;
	}

	.content {
		border-top: 1px solid #e8d8ff;
		padding-top: 1rem;
		background: #fff;
		border-radius: 0.9rem;
		padding-left: 1rem;
		padding-right: 1rem;
		padding-bottom: 1rem;
		box-shadow: 0 10px 24px rgb(45 91 227 / 0.08);
	}

	.content--important {
		border-top-color: #fca5a5;
		background: #fee2e2;
		box-shadow: 0 10px 24px rgb(220 38 38 / 0.14);
	}

	.important-heading {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}

	.important-mark {
		font-size: 2rem;
		line-height: 1;
		color: #dc2626;
		font-weight: 800;
	}

	.content--gift {
		position: relative;
		border: 2px solid #f59e0b;
		background-color: #fff7ed;
		background-image:
			linear-gradient(
				to right,
				transparent calc(50% - 0.55rem),
				rgb(244 63 94 / 0.78) calc(50% - 0.55rem),
				rgb(244 63 94 / 0.78) calc(50% + 0.55rem),
				transparent calc(50% + 0.55rem)
			),
			linear-gradient(
				to bottom,
				transparent calc(50% - 0.35rem),
				rgb(244 63 94 / 0.78) calc(50% - 0.35rem),
				rgb(244 63 94 / 0.78) calc(50% + 0.35rem),
				transparent calc(50% + 0.35rem)
			);
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.55),
			0 10px 24px rgb(249 115 22 / 0.16);
		overflow: hidden;
	}

	.gift-label {
		position: relative;
		background: #fff;
		border: 1px solid #f3e8ff;
		border-radius: 0.7rem;
		padding: 0.75rem 0.7rem 0.65rem;
		margin: 0.15rem auto;
		width: min(100%, 92%);
		box-shadow: 0 6px 12px rgb(124 58 237 / 0.08);
	}

	.gift-label > p:first-child {
		margin-top: 0;
	}

	.content > ul {
		list-style: none;
		padding: 0;
		margin: 0.45rem 0 0;
		display: grid;
		gap: 0.45rem;
	}

	.content > ul > li {
		position: relative;
		padding: 0.2rem 0 0.2rem 1.2rem;
	}

	.content > ul > li::before {
		content: '';
		position: absolute;
		left: 0.28rem;
		top: 0.72rem;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #8b5cf6;
		box-shadow: 0 0 0 3px rgb(139 92 246 / 0.12);
	}

	.world-main-section {
		margin-top: 0.75rem;
		margin-left: -1rem;
		margin-right: -1rem;
		padding: 0.65rem 0.75rem 0.75rem;
		border: 1px solid #d6c5ff;
		border-radius: 0;
		background: #fff;
		box-shadow: 0 6px 16px rgb(124 58 237 / 0.08);
	}

	.world-main-heading {
		margin: 0 0 0.65rem;
		padding: 0.55rem 0.75rem;
		margin-left: -0.75rem;
		margin-right: -0.75rem;
		background: #ede9fe;
		color: #4c1d95;
		font-size: 1.02rem;
		font-weight: 700;
		border-bottom: 1px solid #d6c5ff;
	}

	.world-main-heading.is-complete {
		background: linear-gradient(145deg, #dcfce7, #bbf7d0);
		color: #166534;
		border-bottom-color: #86efac;
	}

	.world-note {
		margin: 0 0 0.7rem;
		padding: 0.55rem 0.65rem;
		border-radius: 0.6rem;
		border: 1px solid #e5e7eb;
		background: #fff;
		color: #4b5563;
	}

	.attendance-required-note {
		margin: 0 0 0.7rem;
		color: #4b5563;
	}

	.rules-accept-row {
		margin-top: 0.75rem;
	}

	.dress-up-buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.45rem;
	}

	.dress-up-heading {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem 0.6rem;
	}

	.dress-up-heading-counts {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.dress-up-heading-count-item {
		display: inline-flex;
		align-items: center;
		gap: 0.24rem;
		padding: 0.1rem 0.4rem;
		border: 1px solid #cfc6fb;
		border-radius: 999px;
		background: rgb(255 255 255 / 0.85);
		font-weight: 700;
		font-size: 0.78rem;
		color: #4c1d95;
	}

	.gift-love-note {
		margin: 0.6rem 0 0;
	}

	.gift-love-count {
		margin: 0.45rem 0 0;
		color: #4b5563;
		font-size: 0.92rem;
	}

	.soft-choice-button {
		border-radius: 0.75rem;
		font: inherit;
		font-size: 1rem;
	}

	.time-overview {
		display: grid;
		gap: 0.6rem;
	}

	.time-cards {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.55rem;
	}

	.time-card {
		border: 1px solid #d6c5ff;
		border-radius: 0.7rem;
		padding: 0.55rem 0.65rem;
		background: #faf8ff;
	}

	.time-card-label,
	.time-card-value {
		margin: 0;
	}

	.time-card-label {
		font-weight: 700;
		color: #4c1d95;
	}

	.time-card-value {
		margin-top: 0.12rem;
		font-weight: 600;
	}

	.time-note {
		margin: 0;
		color: #4b5563;
	}

	.shared-visibility-note {
		margin: 0;
		margin-left: auto;
		color: #6b5aa6;
		font-size: 0.83rem;
		white-space: nowrap;
	}

	.shared-visibility-row {
		margin-top: 0.35rem;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.location-address-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.6rem;
		width: 100%;
	}

	.location-web-group {
		display: inline-flex;
		align-items: baseline;
		gap: 0.3rem;
		white-space: nowrap;
	}

	.location-web-icon {
		font-size: 0.9em;
	}

	.location-web {
		font-weight: 700;
		color: #312e81;
	}

	.location-compact {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.55rem;
		align-items: stretch;
	}

	.location-main {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.55rem;
	}

	.location-panel {
		display: grid;
		grid-template-rows: 0fr;
		width: 100%;
		opacity: 0;
		transition:
			grid-template-rows 240ms ease,
			opacity 240ms ease;
	}

	.location-panel.is-open {
		grid-template-rows: 1fr;
		opacity: 1;
	}

	.location-panel-inner {
		display: grid;
		min-height: 0;
		overflow: hidden;
	}

	.location-panel:not(.is-open) .location-panel-inner {
		visibility: hidden;
		transition: visibility 0s 240ms;
	}

	@media (prefers-reduced-motion: reduce) {
		.location-panel,
		.location-panel-inner {
			transition: none;
		}
	}

	.location-address {
		margin: 0.15rem 0 0;
		font-weight: 700;
		color: #312e81;
	}

	.location-tabs {
		display: inline-flex;
		gap: 0.4rem;
		flex-wrap: nowrap;
		align-items: center;
		width: fit-content;
		margin-top: 0.35rem;
	}

	.location-tab {
		border: 1px solid #d6c5ff;
		border-radius: 999px;
		background: #f9f7ff;
		color: #4c1d95;
		padding: 0.22rem 0.56rem;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 700;
		cursor: pointer;
		white-space: nowrap;
		text-align: center;
		line-height: 1.15;
	}

	.location-tab.is-active {
		background: #7c3aed;
		border-color: #7c3aed;
		color: #fff;
	}

	@media (max-width: 460px) {
		.location-compact {
			grid-template-columns: 1fr;
		}
	}

	.placeholder {
		color: #777;
		margin: 0;
	}

	fieldset {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		border: none;
		padding: 0;
		margin: 0.5rem 0 0;
	}

	.option {
		display: inline-flex;
		flex-direction: row;
		flex: none;
		align-items: center;
		gap: 0.45rem;
		padding: 0.5rem 0.8rem;
		border: 1px solid #b8c2f0;
		border-radius: 999px;
		cursor: pointer;
		user-select: none;
		background: #f8faff;
		transition: transform 120ms ease, box-shadow 120ms ease, border-color 120ms ease;
	}

	.option:hover {
		transform: translateY(-1px);
		border-color: #7c3aed;
		box-shadow: 0 6px 14px rgb(124 58 237 / 0.14);
	}

	.option-icon {
		font-size: 0.95rem;
		line-height: 1;
	}

	.option-label {
		font-weight: 600;
	}

	.option input[type='radio'] {
		position: absolute;
		opacity: 0;
		inline-size: 1px;
		block-size: 1px;
		pointer-events: none;
	}

	.option.option--igen.is-selected {
		background: linear-gradient(135deg, #dcfce7, #bbf7d0);
		border-color: #16a34a;
		box-shadow: 0 8px 18px rgb(22 163 74 / 0.2);
	}

	.option.option--igen.is-selected .option-label {
		color: #166534;
	}

	.option.option--talan.is-selected {
		background: linear-gradient(135deg, #fef3c7, #fde68a);
		border-color: #d97706;
		box-shadow: 0 8px 18px rgb(217 119 6 / 0.2);
	}

	.option.option--talan.is-selected .option-label {
		color: #92400e;
	}

	.option.option--nem.is-selected {
		background: linear-gradient(135deg, #fee2e2, #fecaca);
		border-color: #dc2626;
		box-shadow: 0 8px 18px rgb(220 38 38 / 0.2);
	}

	.option.option--nem.is-selected .option-label {
		color: #991b1b;
	}

	.option.is-selected .option-icon {
		transform: scale(1.05);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}

	label:not(.option) {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		flex: 1 1 12rem;
	}

	input:not([type]) {
		font: inherit;
		padding: 0.5rem;
		border: 1px solid #aaa;
		border-radius: 0.4rem;
		width: 100%;
		box-sizing: border-box;
	}

	textarea {
		font: inherit;
		padding: 0.6rem;
		border: 1px solid #aaa;
		border-radius: 0.4rem;
		width: 100%;
		box-sizing: border-box;
		resize: vertical;
		min-height: 7rem;
	}

	.person {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 0;
	}

	.person + .person {
		border-top: 1px solid #eee;
	}

	.person.participation-zone + .person.participation-zone {
		border-top: none;
		margin-top: 0.55rem;
	}

	.person-name {
		flex: 1 1 10rem;
		margin: 0;
	}

	.person-salutation {
		margin: 0;
		font-weight: 700;
	}

	.person-fullname {
		margin: 0.1rem 0 0;
		font-size: 0.92rem;
		color: #5b5b7a;
	}

	.sleepover-name {
		flex: 1 1 10rem;
		margin: 0;
		font-weight: 600;
	}

	.sleepover-question {
		margin: 0 0 0.4rem;
		font-weight: 700;
	}

	.person-attendance {
		flex: 2 1 16rem;
		margin: 0;
	}

	.person-attendance fieldset {
		margin: 0;
	}

	.invite-note {
		margin: 0.75rem 0 0;
		padding: 0.75rem 0.9rem;
		border-radius: 0.75rem;
		background: #f3edff;
		color: #4c1d95;
	}

	.food-form {
		display: grid;
		gap: 0.75rem;
		margin-top: 1rem;
	}

	.food-form .food-field {
		display: grid;
		gap: 0;
		padding-top: 0.45rem;
		align-items: start;
	}

	.food-items {
		display: grid;
		gap: 0.55rem;
		margin-top: 0.45rem;
	}

	.food-heading-row {
		display: flex;
		align-items: flex-start;
		flex-wrap: wrap;
		gap: 0.55rem;
	}

	.food-heading-row .count-bubble {
		margin-left: auto;
	}

	.food-warning-bubble {
		max-width: min(100%, 16.5rem);
		white-space: normal;
		line-height: 1.25;
		text-align: right;
		justify-content: flex-end;
	}

	.food-heading-row + .role-description {
		margin-top: 0.22rem;
	}

	.food-item-row {
		display: grid;
		gap: 0.4rem;
	}

	.food-item-meta {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		align-items: center;
	}

	.food-item-add {
		width: fit-content;
		border: 1px solid #d6c5ff;
		border-radius: 999px;
		background: #f9f7ff;
		color: #4c1d95;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 700;
		padding: 0.38rem 0.72rem;
		cursor: pointer;
	}

	.option:disabled,
	.others-open-button:disabled {
		opacity: 0.6;
		cursor: not-allowed;
		transform: none;
		box-shadow: none;
	}

	.food-item-add-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.food-item-remove {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.65rem;
		height: 1.65rem;
		border: 1px solid #f3b4b4;
		border-radius: 999px;
		background: #fff3f3;
		color: #b42318;
		font-size: 1rem;
		font-weight: 700;
		cursor: pointer;
	}

	.text-editor-button {
		margin: 0.35rem 0;
		width: fit-content;
		vertical-align: middle;
	}

	.participation-zone {
		padding: 0.75rem;
		border: 1px solid #dcd7ff;
		border-radius: 0.8rem;
		background:
			radial-gradient(circle at 12% 18%, rgb(250 232 255 / 0.9) 0%, transparent 42%),
			radial-gradient(circle at 88% 20%, rgb(219 234 254 / 0.85) 0%, transparent 44%),
			radial-gradient(circle at 75% 82%, rgb(254 240 138 / 0.5) 0%, transparent 36%),
			linear-gradient(140deg, #fffdf7 0%, #fff8f4 52%, #f7fbff 100%);
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.7),
			0 8px 18px rgb(89 86 214 / 0.1);
		transition: box-shadow 180ms ease, transform 180ms ease;
		position: relative;
		overflow: hidden;
	}

	.participation-zone::before {
		content: '';
		position: absolute;
		right: -2.2rem;
		top: -2.6rem;
		width: 6rem;
		height: 6rem;
		border-radius: 999px;
		background: radial-gradient(circle, rgb(255 255 255 / 0.5) 0%, rgb(255 255 255 / 0) 70%);
		pointer-events: none;
	}

	.participation-zone h4 {
		margin: 0 0 0.45rem;
		color: #4c1d95;
	}

	.participation-zone:hover {
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.76),
			0 10px 22px rgb(89 86 214 / 0.14);
	}

	.participation-zone.is-complete {
		border-color: #b8e4c5;
		background:
			radial-gradient(circle at 12% 18%, rgb(220 252 231 / 0.75) 0%, transparent 42%),
			radial-gradient(circle at 88% 20%, rgb(219 234 254 / 0.78) 0%, transparent 44%),
			radial-gradient(circle at 75% 82%, rgb(187 247 208 / 0.45) 0%, transparent 36%),
			linear-gradient(140deg, #f8fff8 0%, #f2fff8 52%, #f4fbff 100%);
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.7),
			0 8px 18px rgb(22 163 74 / 0.12);
	}

	.participation-zone.is-complete:hover {
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.78),
			0 10px 22px rgb(22 163 74 / 0.16);
	}

	.participation-option {
		border-color: #c9c5ff;
		background: linear-gradient(145deg, #ffffff, #fbf8ff);
		color: #4a3f77;
		font-weight: 600;
		box-shadow:
			0 6px 12px rgb(99 102 241 / 0.1),
			inset 0 0 0 1px rgb(255 255 255 / 0.65);
	}

	.participation-option:hover {
		border-color: #9c8cff;
		background: linear-gradient(145deg, #fffef8, #f3f6ff);
		box-shadow:
			0 8px 16px rgb(99 102 241 / 0.16),
			inset 0 0 0 1px rgb(255 255 255 / 0.65);
	}

	.option.soft-choice-button {
		background:
			radial-gradient(circle at 12% 18%, rgb(250 232 255 / 0.9) 0%, transparent 42%),
			radial-gradient(circle at 88% 20%, rgb(219 234 254 / 0.85) 0%, transparent 44%),
			radial-gradient(circle at 75% 82%, rgb(254 240 138 / 0.5) 0%, transparent 36%),
			linear-gradient(140deg, #fffdf7 0%, #fff8f4 52%, #f7fbff 100%);
		border-color: #dcd7ff;
	}

	.option.soft-choice-button .option-label {
		font-weight: 500;
	}

	.love-tap-button {
		position: relative;
		overflow: hidden;
		isolation: isolate;
	}

	.love-tap-button::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 999px;
		background: radial-gradient(circle, rgb(239 68 68 / 0.6) 0%, rgb(239 68 68 / 0.15) 48%, transparent 72%);
		transform: translate(-50%, -50%) scale(0.2);
		opacity: 0;
		pointer-events: none;
		z-index: 0;
	}

	.love-tap-button::after {
		content: '';
		position: absolute;
		inset: -35% auto -35% -55%;
		width: 45%;
		background: linear-gradient(110deg, transparent, rgb(255 255 255 / 0.6), transparent);
		transform: translateX(0) rotate(8deg);
		opacity: 0;
		pointer-events: none;
		z-index: 0;
	}

	.love-tap-button .option-label {
		position: relative;
		z-index: 1;
	}

	.love-tap-button.burst-a {
		animation: love-pulse-a 720ms ease-out;
	}

	.love-tap-button.burst-b {
		animation: love-pulse-b 720ms ease-out;
	}

	.love-tap-button.burst-a::before {
		animation: love-burst-ring-a 720ms ease-out;
	}

	.love-tap-button.burst-b::before {
		animation: love-burst-ring-b 720ms ease-out;
	}

	.love-tap-button.burst-a::after {
		animation: love-shine-a 720ms ease-out;
	}

	.love-tap-button.burst-b::after {
		animation: love-shine-b 720ms ease-out;
	}

	.love-tap-button:active {
		transform: scale(0.98);
	}

	@keyframes love-pulse-a {
		0%,
		100% {
			box-shadow:
				0 6px 12px rgb(99 102 241 / 0.1),
				inset 0 0 0 1px rgb(255 255 255 / 0.65);
		}
		50% {
			box-shadow:
				0 10px 20px rgb(236 72 153 / 0.22),
				inset 0 0 0 1px rgb(255 255 255 / 0.72);
		}
	}

	@keyframes love-pulse-b {
		0%,
		100% {
			box-shadow:
				0 6px 12px rgb(99 102 241 / 0.1),
				inset 0 0 0 1px rgb(255 255 255 / 0.65);
		}
		50% {
			box-shadow:
				0 10px 20px rgb(236 72 153 / 0.22),
				inset 0 0 0 1px rgb(255 255 255 / 0.72);
		}
	}

	@keyframes love-shine-a {
		0%,
		100% {
			transform: translateX(0) rotate(8deg);
			opacity: 0;
		}
		18% {
			opacity: 1;
		}
		52% {
			transform: translateX(280%) rotate(8deg);
			opacity: 0;
		}
	}

	@keyframes love-shine-b {
		0%,
		100% {
			transform: translateX(0) rotate(8deg);
			opacity: 0;
		}
		18% {
			opacity: 1;
		}
		52% {
			transform: translateX(280%) rotate(8deg);
			opacity: 0;
		}
	}

	@keyframes love-burst-ring-a {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.2);
			box-shadow: 0 0 0 0 rgb(239 68 68 / 0);
		}
		16% {
			opacity: 0.82;
			transform: translate(-50%, -50%) scale(1.7);
			box-shadow:
				0 0 0 4px rgb(239 68 68 / 0.2),
				0 0 18px 6px rgb(239 68 68 / 0.24);
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(2.9);
			box-shadow:
				0 0 0 8px rgb(239 68 68 / 0),
				0 0 26px 8px rgb(239 68 68 / 0);
		}
	}

	@keyframes love-burst-ring-b {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.2);
			box-shadow: 0 0 0 0 rgb(239 68 68 / 0);
		}
		16% {
			opacity: 0.82;
			transform: translate(-50%, -50%) scale(1.7);
			box-shadow:
				0 0 0 4px rgb(239 68 68 / 0.2),
				0 0 18px 6px rgb(239 68 68 / 0.24);
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(2.9);
			box-shadow:
				0 0 0 8px rgb(239 68 68 / 0),
				0 0 26px 8px rgb(239 68 68 / 0);
		}
	}

	.option input[type='checkbox'] {
		appearance: none;
		-webkit-appearance: none;
		width: 1.05rem;
		height: 1.05rem;
		margin: 0;
		border-radius: 0.3rem;
		border: 1.5px solid #7ccf9d;
		background: #f6fff9;
		display: inline-grid;
		place-content: center;
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			transform 120ms ease;
	}

	.option input[type='checkbox']::after {
		content: '';
		width: 0.34rem;
		height: 0.58rem;
		border-right: 2px solid #fff;
		border-bottom: 2px solid #fff;
		transform: rotate(45deg) scale(0);
		transform-origin: center;
		transition: transform 120ms ease;
	}

	.option input[type='checkbox']:checked {
		background: linear-gradient(160deg, #22c55e, #16a34a);
		border-color: #15803d;
		box-shadow: 0 0 0 2px rgb(34 197 94 / 0.18);
	}

	.option input[type='checkbox']:checked::after {
		transform: rotate(45deg) scale(1);
	}

	.option input[type='checkbox']:focus-visible {
		outline: none;
		box-shadow: 0 0 0 3px rgb(34 197 94 / 0.25);
	}

	.toggle-option input[type='checkbox'] {
		position: absolute;
		opacity: 0;
		inline-size: 1px;
		block-size: 1px;
		pointer-events: none;
	}

	.toggle-check {
		display: none;
		align-items: center;
		justify-content: center;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 999px;
		border: 1.5px solid #b5b1de;
		background: #fff;
		color: transparent;
		font-size: 0.74rem;
		font-weight: 800;
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			transform 120ms ease;
	}

	.toggle-option.is-selected {
		background: linear-gradient(145deg, #dcfce7, #bbf7d0);
		border-color: #16a34a;
		box-shadow: 0 8px 18px rgb(22 163 74 / 0.18);
	}

	.toggle-option.is-selected .toggle-check {
		display: inline-flex;
		background: linear-gradient(160deg, #22c55e, #16a34a);
		border-color: #15803d;
		color: #fff;
		transform: scale(1.02);
	}

	.others-notes {
		margin-top: 0.6rem;
		padding-top: 0.25rem;
	}

	.others-notes-toggle {
		cursor: pointer;
		width: fit-content;
		font: inherit;
		font-weight: 700;
		font-size: 0.9rem;
		color: #4a3f77;
		background: transparent;
		border: 0;
		padding: 0;
		user-select: none;
		-webkit-user-select: none;
	}

	.others-notes-toggle::after {
		content: '▾';
		display: inline-block;
		margin-left: 0.35rem;
		font-size: 0.75rem;
		transition: transform 180ms ease;
	}

	.others-notes-toggle[aria-expanded='true']::after {
		transform: rotate(180deg);
	}

	.others-notes-list {
		margin: 0.45rem 0 0;
		padding-left: 0;
		list-style: none;
		display: grid;
		gap: 0.35rem;
	}

	.others-notes-list li {
		position: relative;
		padding-left: 1.1rem;
		padding-bottom: 0.15rem;
	}

	.others-notes-list li.is-maybe {
		color: #7a7a95;
	}

	.others-notes-list li::before {
		content: '•';
		position: absolute;
		left: 0.2rem;
		top: 0;
		color: #7c3aed;
		font-weight: 800;
	}

	.others-note-text {
		margin: 0;
		white-space: pre-wrap;
	}

	.others-note-author {
		margin: 0.15rem 0 0;
		font-size: 0.83rem;
		font-weight: 700;
		color: #4a3f77;
	}

	.others-notes-more {
		margin-top: 0.45rem;
	}

	.others-notes-more summary {
		cursor: pointer;
		width: fit-content;
		font-weight: 700;
		font-size: 0.85rem;
		color: #5b21b6;
	}

	.others-open-button {
		margin-top: 0.55rem;
		border: 1px solid #d6c5ff;
		border-radius: 999px;
		background: #f9f7ff;
		color: #4c1d95;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 700;
		padding: 0.38rem 0.72rem;
		cursor: pointer;
	}

	.community-dialog {
		border: none;
		padding: 0;
		background: transparent;
		max-width: none;
		width: 100%;
		transition: opacity 180ms ease;
	}

	.community-dialog[open] {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem;
		box-sizing: border-box;
		animation: dialog-fade-in 180ms ease;
	}

	@media (prefers-reduced-motion: reduce) {
		.community-dialog[open] {
			animation: none;
		}
	}

	.attendance-sheet-handle {
		display: none;
		width: 44px;
		height: 5px;
		border-radius: 999px;
		background: #b7afd9;
		border: none;
		box-shadow: 0 1px 3px rgb(15 23 42 / 0.16);
		margin: 6px auto 8px;
		flex: 0 0 auto;
		touch-action: none;
	}

	@media (max-width: 700px) {
		.attendance-required-dialog[open] {
			position: fixed;
			inset: 0;
			display: flex;
			align-items: flex-end;
			justify-content: stretch;
			padding: 0;
			margin: 0;
			width: 100vw;
			height: 100dvh;
			max-width: none;
			max-height: none;
			border: none;
			background: transparent;
		}

		.attendance-required-dialog .community-dialog-card {
			position: fixed;
			left: 0;
			right: 0;
			bottom: 0;
			width: 100%;
			max-width: none;
			margin: 0;
			border-radius: 1rem 1rem 0 0;
			border-left: none;
			border-right: none;
			border-bottom: none;
			transform: translateY(var(--sheet-drag-offset, 0));
			touch-action: pan-y;
		}

		.attendance-required-dialog.is-dragging .community-dialog-card {
			transition: none;
		}
	}

	.community-dialog::backdrop {
		background: transparent !important;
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
		transform: translateY(var(--sheet-drag-offset, 0));
		transition:
			transform 180ms ease,
			opacity 180ms ease;
	}

	.community-dialog.is-dragging .community-dialog-card {
		transition: none;
	}

	.community-dialog.is-closing {
		opacity: 0;
	}

	.community-dialog.is-closing .community-dialog-card {
		opacity: 0.98;
	}

	.community-dialog-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		padding: 0.8rem 0.8rem 0.6rem;
		min-height: 2.2rem;
		border-bottom: 1px solid #ede9fe;
		flex-shrink: 0;
	}

	.community-dialog-head h5 {
		margin: 0;
		font-size: 1rem;
		color: #312e81;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.invitees-tabs {
		display: flex;
		flex-wrap: nowrap;
		gap: 0.4rem;
		margin-bottom: 0.6rem;
		overflow-x: auto;
		overscroll-behavior: contain;
		touch-action: pan-x;
		scroll-snap-type: x proximity;
		scrollbar-width: none;
	}

	.invitees-tabs::-webkit-scrollbar {
		display: none;
	}

	.invitees-tab {
		flex: none;
		scroll-snap-align: start;
		border: 1px solid #ddd6fe;
		border-radius: 999px;
		background: #f5f3ff;
		color: #4c1d95;
		font: inherit;
		font-size: 0.82rem;
		font-weight: 700;
		padding: 0.26rem 0.58rem;
		cursor: pointer;
	}

	.invitees-tab.is-active {
		background: #7c3aed;
		color: #fff;
		border-color: #7c3aed;
	}

	.community-dialog-close {
		flex-shrink: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		line-height: 1;
		padding: 0.25rem 0.4rem;
		border-color: transparent;
		background: transparent;
		color: #9a94b3;
		font-size: 1.15rem;
		cursor: pointer;
	}

	.community-dialog-close:hover {
		color: #4c1d95;
		background: transparent;
		border-color: transparent;
	}

	.community-dialog-body {
		overflow: auto;
		overscroll-behavior: contain;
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

	.community-author-lines {
		display: grid;
		gap: 0.1rem;
	}

	.community-author-line {
		display: block;
	}

	.community-note-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.55rem;
	}

	.community-note-item {
		border: 1px solid #ede9fe;
		border-radius: 0.6rem;
		padding: 0.55rem 0.6rem;
		background: #faf8ff;
	}

	.community-note-authors {
		display: flex;
		flex-wrap: wrap;
		gap: 0.12rem 0.22rem;
		margin-bottom: 0.35rem;
	}

	.community-note-author {
		font-weight: 700;
		color: #312e81;
	}

	.community-note-author:has(.community-note-maybe) {
		font-weight: 400;
		color: #8b84a8;
	}

	.community-note-maybe {
		font-size: 0.8em;
		font-weight: 400;
		font-style: italic;
		color: #8b84a8;
	}

	.community-note-author:not(:last-child)::after {
		content: ',';
	}

	.community-note-text {
		margin: 0;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	@media (max-width: 700px) {
		main {
			padding-left: 0;
			padding-right: 0;
		}

		.rsvp {
			padding-left: 0;
			padding-right: 0;
		}

		.rsvp-card {
			margin: 0;
			padding-top: 0;
			padding-left: 0;
			padding-right: 0;
			border-left: none;
			border-right: none;
			border-radius: 0;
		}

		.cover-video {
			width: 100%;
			margin: 0;
			min-height: 100vh;
			min-height: 100svh;
			border-radius: 0;
		}

		.cover-video video,
		.cover-poster {
			height: 100vh;
			height: 100svh;
			max-height: none;
			border-radius: 0;
		}

		.cover-overlay {
			left: 0;
			right: 0;
			padding-left: 1rem;
			border-radius: 0;
		}

		.cover-video-sound {
			right: 1.05rem;
			top: -4.5rem;
			z-index: 2;
		}

		.cover-scroll-hint {
			top: -2.35rem;
			z-index: 2;
		}

		.cover-content {
			margin: 0;
			padding: 0.5rem 1rem 1rem;
		}

		.mobile-only {
			display: block;
		}

		.desktop-only {
			display: none;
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

		.community-dialog.is-closing .community-dialog-card {
			transform: translateY(calc(100% + 1.5rem));
		}

		.community-dialog[open] .community-dialog-card {
			animation: sheet-slide-up 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
		}

		@media (prefers-reduced-motion: reduce) {
			.community-dialog[open] .community-dialog-card {
				animation: none;
			}
		}

		.attendance-sheet-handle {
			display: block;
		}

		.community-dialog-close {
			display: none;
		}

		.community-dialog-head {
			min-height: 2.6rem;
			padding: 0 0.75rem;
			border-bottom: none;
			touch-action: none;
		}

		.community-dialog-head h5 {
			min-width: 0;
		}

		.community-dialog-body {
			padding: 0.2rem 0.75rem max(0.9rem, env(safe-area-inset-bottom));
		}

		.invitees-tabs {
			gap: 0.3rem;
		}

		.invitees-tab {
			font-size: 0.76rem;
			padding: 0.23rem 0.5rem;
		}

		.community-table-wrap {
			overflow-x: visible;
		}

		.community-table thead {
			display: none;
		}

		.community-table,
		.community-table tbody,
		.community-table tr,
		.community-table td {
			display: block;
			width: 100%;
		}

		.community-table tr {
			border: 1px solid #e9ddff;
			border-radius: 0.6rem;
			padding: 0.38rem 0.45rem;
			margin-bottom: 0.45rem;
			background: #faf8ff;
			box-sizing: border-box;
			max-width: 100%;
		}

		.community-table td {
			border-bottom: none;
			padding: 0.16rem 0;
			box-sizing: border-box;
			max-width: 100%;
		}

		.community-table td:first-child {
			font-weight: inherit;
			color: inherit;
			padding-top: 0;
		}

		.community-table td:not(:first-child)::before {
			content: '– ';
			font-weight: 400;
			color: #7c3aed;
		}

		.food-heading-row {
			display: grid;
			gap: 0.3rem;
			align-items: start;
			margin-bottom: 0.18rem;
		}

		.food-heading-row .count-bubble {
			margin-left: 0;
			margin-top: 0;
			justify-self: start;
			width: fit-content;
			max-width: 100%;
		}

		.help-row {
			display: grid;
			gap: 0.3rem;
			align-items: flex-start;
		}

		.help-row .count-bubble {
			margin-left: 0;
			margin-top: 0;
			justify-self: start;
			width: fit-content;
			max-width: 100%;
		}
	}

	.fancy-textarea {
		margin-top: 0;
		border: 1.5px solid #d6c5ff;
		border-radius: 0.7rem;
		background: #fff;
		min-height: 8.5rem;
		position: relative;
		z-index: 1;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 120ms ease;
	}

	.fancy-textarea:focus {
		outline: none;
		border-color: #8b8ba8;
		box-shadow: 0 0 0 3px rgb(139 139 168 / 0.15);
		transform: translateY(-1px);
	}

	.fancy-input {
		margin-top: 0;
		border: 1.5px solid #d6c5ff;
		border-radius: 0.7rem;
		background: #fff;
		padding: 0.5rem 0.6rem;
		font: inherit;
		width: 100%;
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 120ms ease;
	}

	.fancy-input:focus {
		outline: none;
		border-color: #8b8ba8;
		box-shadow: 0 0 0 3px rgb(139 139 168 / 0.15);
		transform: translateY(-1px);
	}

	.fancy-select {
		border: 1.5px solid #d6c5ff;
		border-radius: 0.7rem;
		background: #fff;
		padding: 0.42rem 0.55rem;
		font: inherit;
		color: #312e81;
	}

	.schedule-card {
		margin-top: 0.8rem;
		padding: 0.9rem;
	}

	.schedule-card h3 {
		margin: 0 0 0.4rem;
		font-size: 1.05rem;
	}

	.schedule-person {
		padding: 0.6rem 0;
	}

	.schedule-person + .schedule-person {
		border-top: 1px solid #eee;
	}

	.schedule-name {
		margin: 0 0 0.45rem;
		font-weight: 700;
	}

	.schedule-form {
		display: grid;
		gap: 0.65rem;
	}

	.schedule-compact {
		--thumb-size: 1.2rem;
		--rail-pad: calc(var(--thumb-size) / 2);
		--active-width: calc(100% - (var(--rail-pad) * 2));
		display: grid;
		gap: 0.5rem;
	}

	.schedule-summary {
		margin: 0 0 0.25rem;
		font-weight: 600;
		font-size: 0.95rem;
	}

	.schedule-summary-parts {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 0.1rem 0.4rem;
	}

	.schedule-summary-part {
		white-space: nowrap;
	}

	@media (max-width: 700px) {
		.schedule-summary-parts {
			display: grid;
			gap: 0.1rem;
		}
	}

	.range-dual {
		position: relative;
		height: 2rem;
		border-radius: 999px;
		background:
			linear-gradient(
				90deg,
				#dbeafe 0%,
				#bfdbfe 12%,
				#f59e0b 20%,
				#f97316 24%,
				#312e81 31%,
				#0f172a 56%,
				#1e293b 66%,
				#334155 72%,
				#7dd3fc 80%,
				#fde68a 88%,
				#fef3c7 100%
			);
		box-shadow: inset 0 0 0 1px rgb(30 64 175 / 0.22);
	}

	.range-dual::before {
		content: '';
		position: absolute;
		top: 0.38rem;
		bottom: 0.38rem;
		left: calc(var(--rail-pad) + (var(--active-width) * var(--start-ratio)));
		width: calc(var(--active-width) * (var(--end-ratio) - var(--start-ratio)));
		border-radius: 999px;
		background: rgb(255 255 255 / 0.28);
		box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.25);
	}

	.range-handle {
		position: absolute;
		inset: 0;
		width: 100%;
		margin: 0;
		background: transparent;
		appearance: none;
		pointer-events: none;
	}

	.range-handle::-webkit-slider-runnable-track {
		height: 2rem;
		background: transparent;
	}

	.range-handle::-moz-range-track {
		height: 2rem;
		background: transparent;
	}

	.range-handle::-webkit-slider-thumb {
		appearance: none;
		width: var(--thumb-size);
		height: var(--thumb-size);
		border-radius: 50%;
		border: 2px solid #fff;
		background: #6d28d9;
		box-shadow: 0 3px 8px rgb(0 0 0 / 0.22);
		pointer-events: auto;
		cursor: pointer;
		margin-top: 0.4rem;
	}

	.range-handle::-moz-range-thumb {
		width: var(--thumb-size);
		height: var(--thumb-size);
		border-radius: 50%;
		border: 2px solid #fff;
		background: #6d28d9;
		box-shadow: 0 3px 8px rgb(0 0 0 / 0.22);
		pointer-events: auto;
		cursor: pointer;
	}

	.schedule-scale {
		position: relative;
		height: 1.15rem;
	}

	.schedule-scale-mark {
		position: absolute;
		left: calc(var(--rail-pad) + (var(--active-width) * var(--mark-ratio)));
		transform: translateX(-50%);
		top: 0;
		font-size: 0.75rem;
		color: #4c1d95;
		font-weight: 700;
	}

	.schedule-scale-mark::before {
		content: '';
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		top: -0.5rem;
		width: 1px;
		height: 0.4rem;
		background: rgb(76 29 149 / 0.45);
	}

	.others-open-row {
		display: inline-flex;
		max-width: 100%;
		flex-wrap: nowrap;
		align-items: center;
		gap: 0.75rem;
		margin: 0.35rem 0;
		vertical-align: middle;
	}

	.others-open-row .others-open-button {
		margin: 0;
	}

	.others-open-row .schedule-declined {
		min-width: 0;
	}

	.schedule-declined {
		margin: 0;
		font-weight: 600;
		color: #b42318;
	}

	.person-attendance-declined {
		flex: 2 1 16rem;
	}

	.help-row {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 0.6rem;
		padding: 0.5rem 0;
	}

	.role-zone {
		margin-top: 0.45rem;
	}

	.role-description {
		margin: 0 0 0.6rem;
		padding: 0 0 0.5rem;
		border-bottom: 1px solid #d6c5ff;
		color: #4a3f77;
	}

	.role-description.is-complete {
		color: #166534;
		border-bottom-color: #86efac;
	}

	.role-question-row {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}

	.role-question {
		margin: 0;
		font-weight: 700;
	}

	.role-question-row .count-bubble {
		margin-left: auto;
	}

	.role-participants-flow {
		margin-top: 0.45rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.role-person-item {
		display: inline-flex;
		align-items: center;
		margin: 0;
		padding: 0;
		border: none;
		background: transparent;
	}

	.role-zone .help-row + .help-row {
		border-top: 1px solid rgb(124 58 237 / 0.12);
	}

	.mobile-only {
		display: none;
	}

	.desktop-only {
		display: flex;
	}

	@media (max-width: 700px) {
		.mobile-only {
			display: block;
		}

		.desktop-only {
			display: none;
		}
	}

	.count-bubble {
		display: inline-flex;
		align-items: center;
		border-radius: 999px;
		padding: 0.2rem 0.58rem;
		font-size: 0.78rem;
		font-weight: 700;
		white-space: nowrap;
		border: 1px solid #d5d9ff;
		color: #4a3f77;
		background: linear-gradient(145deg, #fff, #f3f6ff);
		user-select: none;
		-webkit-user-select: none;
	}

	.help-row .count-bubble {
		margin-left: auto;
	}

	.count-bubble.is-empty {
		color: #8a2f3c;
		border-color: #efc7cf;
		background: linear-gradient(145deg, #fff7f8, #ffeef1);
	}

	.count-bubble.is-active {
		color: #1f6b3f;
		border-color: #b7e5c7;
		background: linear-gradient(145deg, #f7fff9, #ecfff3);
	}

	.count-bubble.is-maybe-only {
		color: #7a5200;
		border-color: #f3d37a;
		background: linear-gradient(145deg, #fffaf0, #fff1c7);
	}


	.error {
		color: #b42318;
	}

	.save-toast {
		position: fixed;
		top: 0.9rem;
		right: 0.9rem;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.45rem 0.72rem;
		border-radius: 999px;
		font-size: 0.84rem;
		font-weight: 700;
		box-shadow: 0 8px 18px rgb(0 0 0 / 0.16);
		z-index: 40;
		white-space: nowrap;
		transition:
			opacity 180ms ease,
			transform 180ms ease,
			background-color 220ms ease,
			color 220ms ease;
	}

	.save-toast.is-hidden {
		opacity: 0;
		transform: translateY(-0.2rem);
		pointer-events: none;
	}

	.save-toast--saving {
		background: #312e81;
		color: #fff;
	}

	.save-toast--saved {
		background: #166534;
		color: #fff;
	}

	.save-toast--error {
		background: #b42318;
		color: #fff;
	}

	.save-spinner {
		width: 0.85rem;
		height: 0.85rem;
		border: 2px solid rgb(255 255 255 / 0.35);
		border-top-color: #fff;
		border-radius: 999px;
		animation: spin 0.8s linear infinite;
	}

	@media (max-width: 700px) {
		.save-toast {
			top: 0.65rem;
			right: 0.65rem;
			gap: 0.35rem;
			padding: 0.35rem 0.62rem;
			font-size: 0.74rem;
			max-width: calc(100vw - 1.2rem);
		}

		.save-spinner {
			width: 0.72rem;
			height: 0.72rem;
		}
	}

	@keyframes dialog-fade-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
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

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>

