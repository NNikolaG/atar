package identity

import "github.com/mileusna/useragent"

// Imena za listu sesija, u lokativu: "Chrome na macOS-u".
var (
	webBrowsers = map[string]string{
		useragent.Chrome:         "Chrome",
		useragent.Firefox:        "Firefox",
		useragent.Safari:         "Safari",
		useragent.MobileSafari:   "Safari",
		useragent.Edge:           "Edge",
		useragent.Opera:          "Opera",
		useragent.Vivaldi:        "Vivaldi",
		useragent.SamsungBrowser: "Samsung Internet",
	}
	webPlatforms = map[string]string{
		useragent.MacOS:    "macOS-u",
		useragent.Windows:  "Windows-u",
		useragent.Linux:    "Linuxu",
		useragent.ChromeOS: "ChromeOS-u",
		useragent.Android:  "Androidu",
	}
)

// WebDeviceName izvodi ime veb sesije iz User-Agent zaglavlja (ugovor: Client.device_name),
// bez verzija. Nepoznat pregledač i sistem daju nil, pa veb prikazuje opšte ime.
func WebDeviceName(userAgent string) *string {
	ua := useragent.Parse(userAgent)
	if ua.Bot {
		return nil
	}

	browser, knownBrowser := webBrowsers[ua.Name]
	platform, knownPlatform := webPlatforms[ua.OS]
	if ua.OS == useragent.IOS {
		platform, knownPlatform = "iPhone-u", true
		if ua.Tablet {
			platform = "iPad-u"
		}
	}

	var name string
	switch {
	case knownBrowser && knownPlatform:
		name = browser + " na " + platform
	case knownBrowser:
		name = browser
	case knownPlatform:
		name = "Pregledač na " + platform
	default:
		return nil
	}

	return &name
}
