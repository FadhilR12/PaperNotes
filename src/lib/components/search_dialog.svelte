<script lang="ts">
	import type { Folder, Note } from '$lib/repository/type.js';
	import type NoteDialog from './note_dialog.svelte';
	let {
		notes,
		folders,
		noteDialog
	}: { notes: Note[]; folders: Folder[]; noteDialog: NoteDialog | undefined } = $props();

	let dialogElement: HTMLDialogElement;
	let searchQuery = $state('');

	let filteredData: Note[] = $derived(
		notes.filter((val: Note) => {
			let include = true;
			if (searchQuery.length > 0) {
				const searchData = [val.title, val.desc, ...val.tags.map((tag) => tag.name)]
					.join(' ')
					.toLowerCase();
				include = include && searchData.includes(searchQuery.toLowerCase());
			}
			return include;
		})
	);

	export function open() {
		dialogElement.showModal();
	}

	export function close() {
		searchQuery = '';
		dialogElement.close();
	}
</script>

<dialog
	bind:this={dialogElement}
	class="m-auto w-[calc(100%-2rem)] max-w-2xl rounded-2xl border border-line bg-paper p-0 text-ink shadow-lift backdrop:bg-ink/25"
	id="search-dialog"
>
	<div class="p-5 sm:p-6">
		<div class="flex items-center justify-between">
			<h2 class="text-xl font-bold">Cari catatan</h2>
			<button
				onclick={close}
				class="grid h-9 w-9 cursor-pointer place-items-center rounded-full text-muted transition hover:bg-soft"
				id="close-search"
				type="button"
				aria-label="Tutup pencarian"
				><span class="material-symbols-outlined text-xl" aria-hidden="true">close</span></button
			>
		</div>
		<label class="mt-5 flex h-12 items-center rounded-lg bg-soft px-4" for="note-search"
			><span class="material-symbols-outlined text-xl text-muted" aria-hidden="true">search</span
			><input
				bind:value={searchQuery}
				class="min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-[#75777a]"
				id="note-search"
				type="search"
				placeholder="Cari catatanmu..."
				autocomplete="off"
			/></label
		>
		<div class="mt-4 max-h-80 space-y-2 overflow-y-auto" id="search-results" aria-live="polite">
			{#each filteredData as data}
				<button
					onclick={() => {
						close();
						noteDialog?.open(data, folders);
					}}
					class="block w-full rounded-lg px-3 py-3 text-left transition hover:bg-soft"
					type="button"
					><span class="block text-sm font-bold">{data.title}</span><span
						class="mt-1 block truncate text-sm text-muted">{data.desc}</span
					></button
				>
			{/each}
			{#if filteredData.length === 0}
				<p class="px-3 py-6 text-center text-sm text-muted">Tidak ada catatan yang cocok.</p>
			{/if}
		</div>
	</div>
</dialog>
