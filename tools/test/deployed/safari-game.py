"""Exercise the published game with native SafariDriver on a standard macOS runner."""
from contextlib import suppress
import hashlib
import json
from pathlib import Path
import subprocess
from urllib.request import urlopen

from selenium import webdriver
from selenium.common.exceptions import TimeoutException, WebDriverException
from selenium.webdriver.common.by import By
from selenium.webdriver.safari.service import Service
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


BASE = "https://rambada2422-blip.github.io/bible_onyou/candidate/"
MANIFEST = "7e697d4051e575cf81c1eb20c05ea11ba6d2b0e05bbf981336d2da63ccdb931c"
OUT = Path("safari-results")
OUT.mkdir(exist_ok=True)


def simulator():
    inventory = subprocess.check_output(["xcrun", "simctl", "list", "devices", "available", "-j"], text=True)
    devices = json.loads(inventory)["devices"]
    runtimes = sorted((key for key in devices if ".iOS-" in key),
                      key=lambda key: tuple(map(int, key.split(".iOS-")[-1].split("-"))), reverse=True)
    for runtime in runtimes:
        for device in devices[runtime]:
            if device["name"].startswith("iPhone ") and device.get("isAvailable"):
                return device
    return None


def session(device=None):
    options = webdriver.SafariOptions()
    if device:
        options.set_capability("platformName", "iOS")
        options.set_capability("safari:useSimulator", True)
        options.set_capability("safari:deviceUDID", device["udid"])
    return webdriver.Safari(service=Service("/usr/bin/safaridriver", log_output=str(OUT / "native-driver.log")), options=options)


def exercise(driver, device):
    mode = "iPhone-Simulator" if device else "macOS-Safari"
    wait = WebDriverWait(driver, 25)
    def css(selector):
        return wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, selector)))

    def shot(name):
        driver.save_screenshot(str(OUT / (mode + "-" + name + ".png")))

    def save(key):
        return driver.execute_script("return JSON.parse(localStorage.getItem(arguments[0]))", key)

    def dimensions():
        return driver.execute_script("return [innerWidth,innerHeight,document.documentElement.scrollWidth]")

    def rotate():
        subprocess.run(["open", "-a", "Simulator"], check=False, timeout=10)
        subprocess.run(["osascript", "-e", 'tell application "System Events" to key code 124 using command down'],
                       check=False, timeout=10)

    driver.set_page_load_timeout(50)
    outcome = {"mode": mode, "browser": driver.capabilities.get("browserName"),
               "version": driver.capabilities.get("browserVersion"), "screens": [], "manifest": MANIFEST}
    if device:
        outcome["device"] = device["name"]
    try:
        driver.get(BASE)
        outcome["userAgent"] = driver.execute_script("return navigator.userAgent")
        assert "Safari" in outcome["userAgent"]
        assert ("iPhone" in outcome["userAgent"]) == bool(device), outcome["userAgent"]
        css("#title-main").click()
        css(".tier").click()
        css(".char:nth-child(2)").click()
        for orientation, width, height in (("portrait", 510, 930), ("landscape", 1060, 510)):
            if device:
                current = dimensions()
                if (current[0] < current[1]) != (orientation == "portrait"):
                    with suppress(subprocess.SubprocessError, OSError):
                        rotate()
            else:
                driver.set_window_rect(x=0,y=0,width=width,height=height)
            try:
                WebDriverWait(driver, 7).until(lambda d: (dimensions()[0] < dimensions()[1]) == (orientation == "portrait"))
            except TimeoutException:
                if device:
                    outcome["simulatorRotation"] = "OS did not rotate; check desktop window separately"
                    continue
                raise
            sizes = dimensions()
            assert sizes[2] <= sizes[0] + 1, sizes
            shot(orientation)
            outcome["screens"].append({"orientation":orientation,"size":sizes[:2]})
        ready = wait.until(EC.element_to_be_clickable((By.XPATH, "//button[normalize-space()='출발 준비 완료']")))
        ready.click()
        css("#hub-goshen")
        profile = save("bo_demo_v1")
        assert profile["tier"] == "t1" and profile["char"] == "hyu", profile
        # This public lightweight field is reachable from the timeline and shares its save.
        driver.get(BASE + "expedition.html?village=paper#road-goshen")
        css('[data-go="e"]').click()
        wait.until(lambda d: (save("onyou.exodus.road.v1") or {}).get("s", {}).get("turn") == 1)
        cart = save("onyou.exodus.road.v1")["s"]["cart"]
        assert cart == {"x":4, "y":4}, cart
        driver.get(BASE)
        title = css("#title-main")
        assert title.text.strip() == "이어서 탐험하기", title.text
        title.click()
        css("#hub-goshen")
        assert save("bo_demo_v1") == profile
        driver.get(BASE + "expedition.html?village=paper#road-goshen")
        css("#rd-act")
        assert save("onyou.exodus.road.v1")["s"]["cart"] == cart
        driver.get(BASE)
        sound = css(".entry-sound")
        previously_on = driver.execute_script("return OnyouCampaign.sound()")
        sound.click()
        wait.until(lambda d: driver.execute_script("return OnyouCampaign.sound()") != previously_on)
        if driver.execute_script("return OnyouCampaign.sound()"):
            sound.click()
        assert driver.execute_script("return OnyouCampaign.sound()") is False
        driver.get(BASE + "preview.html#palace")
        css(".watch-launch").click()
        css(".watch-film-control button").click()
        video = wait.until(lambda d: d.execute_script("const v=document.querySelector('video');return v && v.currentTime>0.3 && {src:v.currentSrc,seconds:v.currentTime,muted:v.muted,w:v.videoWidth,h:v.videoHeight};"))
        assert video["src"].endswith(".mp4") and video["muted"] and video["w"] > 0, video
        shot("played-film")
        css(".watch-film-control button").click()
        wait.until(lambda d: not d.find_elements(By.CSS_SELECTOR,"video"))
        css(".watch-close").click()
        css(".watch-launch")
        outcome.update({"profile":"8–10 Hyu","savedCart":cart,"film":video,"passed":True})
        print(json.dumps(outcome,ensure_ascii=False),flush=True)
        return outcome
    except Exception:
        with suppress(Exception):
            shot("failure")
        raise
    finally:
        (OUT / (mode+".json")).write_text(json.dumps(outcome,ensure_ascii=False,indent=2))


def main():
    with urlopen(BASE+"manifest.json", timeout=30) as response:
        assert hashlib.sha256(response.read()).hexdigest() == MANIFEST
    device = simulator()
    if device:
        driver = None
        try:
            print("Attempting iPhone simulator", device["name"], flush=True)
            subprocess.run(["xcrun","simctl","bootstatus",device["udid"],"-b"],check=True,timeout=240)
            driver = session(device)
        except (WebDriverException, subprocess.SubprocessError) as err:
            print("iPhone simulator session unavailable:",str(err)[:600], flush=True)
        if driver:
            try:
                result = exercise(driver,device)
                if len(result["screens"]) == 2:
                    return
            finally:
                driver.quit()
    print("Testing desktop Safari. Screen changes are native window sizes.",flush=True)
    if device:
        subprocess.run(["xcrun", "simctl", "shutdown", device["udid"]], check=False, timeout=45)
    subprocess.run(["open", "-a", "Safari"], check=False, timeout=15)
    driver = session()
    try:
        exercise(driver,None)
    finally:
        driver.quit()


if __name__ == "__main__":
    main()
