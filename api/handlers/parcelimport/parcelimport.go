// Package parcelimport je prvi korak uvoza parcela: čitanje granica iz datoteke.
package parcelimport

import (
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/parcels"
)

type ReadFile struct {
	File *web.Upload `json:"file"`
}

func (f *ReadFile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.File,
			rule.Required.Message("Izaberi datoteku sa granicama."),
			rule.Max(parcels.MaxImportFileKB).Message("Datoteka može imati najviše 5 MB."),
		),
	)
}

// Store: granice iz KML, KMZ ili GeoJSON datoteke, bez čuvanja (ugovor: previewParcelImport).
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[ReadFile]()
	if err != nil {
		return web.Fail(err)
	}
	file, err := form.File.Open()
	if err != nil {
		return web.Fail(err)
	}
	defer file.Close()

	preview, err := parcels.ReadImport(r, file, form.File.Size)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(preview)
}
