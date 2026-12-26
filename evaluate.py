"""Small diagnostic set, not a production benchmark."""
from api import Router, route

CASES = {
    "Zugang": ["Passwrot vergessen", "Mein Login scheitert", "Konto gesperrt", "Berechtigungen fehlen"],
    "Netzwerk": ["WLAN Empfang", "Verbindungsabbruch beim VPN", "Internet langsam", "Netzwerkfehler"],
    "Software": ["Excel stürzt ab", "Outlok empfängt nichts", "Lizenz abgelaufen", "Programm hängt"],
    "Hardware": ["Druckerproblem", "Bildschrim flackert", "Akku lädt kaum", "Meine Maus reagiert nicht"],
    None: ["VPN und Drucker", "Urlaub beantragen", "Hallo", "Laptop startet nicht, Teams startet nicht"],
}


def evaluate(predict):
    correct = wrong = reviewed = 0
    for target, texts in CASES.items():
        for text in texts:
            team = predict(text)["team"]
            if team is None:
                reviewed += 1
            elif team == target:
                correct += 1
            else:
                wrong += 1
                print(f"  {text}: {team}, expected {target}")
    print(f"{correct} correct routes, {wrong} incorrect routes, {reviewed} reviews")


if __name__ == "__main__":
    for mode in ("word", "char_wb"):
        print(mode)
        evaluate(Router(mode).predict)
    print("hybrid")
    evaluate(route)
