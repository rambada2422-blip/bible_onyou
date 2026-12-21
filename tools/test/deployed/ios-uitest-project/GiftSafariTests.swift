import XCTest

final class GiftSafariTests: XCTestCase {
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")

    func evidence(_ label: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = label
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func button(_ text: String) -> XCUIElement {
        safari.buttons.matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }

    func testPublicGame() throws {
        continueAfterFailure = false
        safari.activate()
        XCUIDevice.shared.orientation = .portrait
        let start = button("탐험 시작")
        if !start.waitForExistence(timeout: 20) {
            // Safari's first-run landing page can receive the first activation.
            // Opening the already requested HTTPS address via its address field is normal user input.
            let address = safari.textFields.firstMatch
            if address.exists && address.isHittable {
                address.tap()
                address.typeText("https://rambada2422-blip.github.io/bible_onyou/candidate/\n")
            }
        }
        let titleVisible = start.waitForExistence(timeout: 25)
        evidence("01-iPhone-Safari-cover")
        XCTAssertTrue(titleVisible, safari.debugDescription)
        print("NATIVE_SAFARI_COVER=visible")
        start.tap()
        let youngest = button("8~10세")
        XCTAssertTrue(youngest.waitForExistence(timeout: 20), safari.debugDescription)
        youngest.tap()
        let hyu = button("휴")
        XCTAssertTrue(hyu.waitForExistence(timeout: 15), safari.debugDescription)
        hyu.tap()
        evidence("02-iPhone-Safari-age-and-friend")
        let ready = button("출발 준비 완료")
        XCTAssertTrue(ready.waitForExistence(timeout: 15), safari.debugDescription)
        ready.tap()
        let goshen = button("고센 마을")
        XCTAssertTrue(goshen.waitForExistence(timeout: 20), safari.debugDescription)
        evidence("03-iPhone-Safari-timeline")
        print("NATIVE_SAFARI_TIMELINE=8-10,Hyu")
    }
}
