package identity

import (
	"bufio"
	"context"
	_ "embed"
	"strings"

	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
)

// Pravila za lozinku (odluka 0009, ASVS 6.2): 8 do 128 znakova, bilo koji znakovi,
// bez najčešćih lozinaka i bez reči iz konteksta (ime, email, "atar").
const (
	PasswordMin = 8
	PasswordMax = 128
)

//go:embed common_passwords.txt
var commonPasswordsFile string

var commonPasswords = func() map[string]struct{} {
	set := make(map[string]struct{}, 2200)
	sc := bufio.NewScanner(strings.NewReader(commonPasswordsFile))
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line != "" && !strings.HasPrefix(line, "#") {
			set[line] = struct{}{}
		}
	}

	return set
}()

// PasswordRules su pravila za novu lozinku, sa porukama na srpskom.
func PasswordRules() []validation.Rule {
	return []validation.Rule{
		rule.Required.Message("Unesi lozinku."),
		rule.Min(PasswordMin).Message("Lozinka mora imati bar :min znakova."),
		rule.Max(PasswordMax).Message("Lozinka može imati najviše :max znakova."),
		passwordPolicy{},
	}
}

type passwordPolicy struct{}

// Validate odbija najčešće lozinke i lozinke od imena i emaila iz istog zahteva.
func (passwordPolicy) Validate(_ context.Context, field validation.Field) error {
	if msg := WeakPasswordReason(field.String(), otherString(field, "name"), otherString(field, "email")); msg != "" {
		return field.Fail(msg)
	}

	return nil
}

func otherString(field validation.Field, name string) string {
	return field.Other(name).String()
}

// WeakPasswordReason vraća poruku ako je lozinka slaba, ili "" ako je u redu.
func WeakPasswordReason(password, name, email string) string {
	p := strings.ToLower(password)
	if _, ok := commonPasswords[p]; ok {
		return "Lozinka je među najčešćim lozinkama. Izaberi drugu."
	}
	if strings.Contains(p, "atar") {
		return "Lozinka ne sme da sadrži reč „atar”."
	}
	email = strings.ToLower(strings.TrimSpace(email))
	local, _, _ := strings.Cut(email, "@")
	name = strings.ToLower(strings.TrimSpace(name))
	for _, w := range []string{email, local, name, strings.ReplaceAll(name, " ", "")} {
		if len([]rune(w)) >= 4 && p == w {
			return "Lozinka ne sme da bude isto što i ime ili email."
		}
	}

	return ""
}
