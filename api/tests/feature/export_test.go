package feature_test

import (
	"strings"
	"testing"

	"app/tests"
)

// Izvoz (ugovor: exportMyData): sve što nalog ima, i ništa tuđe.
func TestTheExportHoldsEverythingTheAccountOwnsAndNothingElse(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "izvoz@example.com")
	login(client.NewBrowser(), "izvoz@example.com", strongPassword).AssertOK()
	forest := createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.005, 0.003))
	createParcel(t, as, "Abonos", rectangle(19.90, 45.15, 0.005, 0.003))
	alertID := insertAlert(t, client, forest.ID, "2026-11-01")
	as.PutJSON("/v1/alerts/"+alertID+"/feedback", map[string]any{"feedback": "own_activity"}).AssertOK()
	other := owner(client, "komsija@example.com")
	foreign := createParcel(t, other, "Tuđa", rectangle(19.95, 45.15, 0.005, 0.003))
	insertAlert(t, client, foreign.ID, "2026-11-02")

	res := as.GetJSON("/v1/me/export").AssertOK()
	if d := res.Header.Get("Content-Disposition"); !strings.HasPrefix(d, `attachment; filename="noro-izvoz-`) {
		t.Errorf("izvoz mora da se sačuva kao fajl, Content-Disposition je %q", d)
	}
	type export struct {
		User struct {
			Email string `json:"email"`
		} `json:"user"`
		Plan struct {
			Plan struct {
				Code string `json:"code"`
			} `json:"plan"`
		} `json:"plan"`
		Sessions []struct {
			Current bool `json:"current"`
		} `json:"sessions"`
		Parcels []struct {
			Name string `json:"name"`
		} `json:"parcels"`
		Alerts []struct {
			ID       string  `json:"id"`
			Feedback *string `json:"feedback"`
		} `json:"alerts"`
	}
	e := res.JSON[export]()
	if e.User.Email != "izvoz@example.com" || e.Plan.Plan.Code != "imanje" || len(e.Sessions) != 2 {
		t.Errorf("nalog, paket i oba uređaja: %+v", e)
	}
	if len(e.Parcels) != 2 || e.Parcels[0].Name != "Abonos" || e.Parcels[1].Name != "Bukva" {
		t.Errorf("samo svoje parcele, po imenu: %+v", e.Parcels)
	}
	if len(e.Alerts) != 1 || e.Alerts[0].ID != alertID || e.Alerts[0].Feedback == nil || *e.Alerts[0].Feedback != "own_activity" {
		t.Errorf("upozorenje sa odgovorom: %+v", e.Alerts)
	}
}
