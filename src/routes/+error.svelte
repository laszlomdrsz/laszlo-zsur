<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>Hiba · {page.status}</title>
</svelte:head>

<main class="error-page">
	<h1>{page.status === 404 ? 'Nem találjuk ezt a meghívót' : 'Váratlan hiba történt'}</h1>
	<p>
		{page.status === 404
			? 'A link hibás, vagy a meghívó már nem létezik. Ellenőrizd a kapott linket.'
			: 'Kérlek, próbáld meg később újra.'}
	</p>
	<a href="https://madaraszlaszlo.hu">Vagy inkább nézd meg a weboldalamat 🦘</a>
</main>

<style>
	.error-page {
		min-height: 100dvh;
		display: grid;
		place-content: center;
		gap: 1rem;
		padding: 2rem;
		text-align: center;
		font-family: inherit;
	}

	h1 {
		margin: 0;
		font-size: clamp(1.5rem, 4vw, 2.25rem);
	}

	a {
		justify-self: center;
		padding: 0.6rem 1.2rem;
		border-radius: 999px;
		background: #7c3aed;
		color: #fff;
		text-decoration: none;
	}
</style>
