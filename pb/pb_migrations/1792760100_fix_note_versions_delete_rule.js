/// <reference path="../pb_data/types.d.ts" />
// note_versions.deleteRule sempat tersimpan NULL (hanya superuser), sehingga
// penghapusan versi lama (maks. 3 versi) saat mengedit catatan gagal dengan
// "Only superusers can perform this action."
migrate(
	(app) => {
		const versions = app.findCollectionByNameOrId('note_versions');
		versions.listRule = 'note_id.user = @request.auth.id';
		versions.viewRule = 'note_id.user = @request.auth.id';
		versions.createRule = 'note_id.user = @request.auth.id';
		versions.deleteRule = 'note_id.user = @request.auth.id';
		app.save(versions);
	},
	(app) => {
		const versions = app.findCollectionByNameOrId('note_versions');
		versions.deleteRule = null;
		app.save(versions);
	}
);
