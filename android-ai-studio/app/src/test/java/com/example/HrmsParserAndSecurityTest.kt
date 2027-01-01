package com.example

import com.example.data.remote.HrmsJsonParser
import org.junit.Assert.*
import org.junit.Test

/** Synthetic non-personal fixtures. No live HRMS values or credentials. */
class HrmsParserAndSecurityTest {
    @Test fun parsesSharedNotificationArchive() {
        val raw = """{"people":[],"posts":[],"settings":{"posting":true,"employeeFeedPosting":false},"notifications":[{"id":"fixture-notice","title":"Fixture","text":"Test only","read":true,"archivedAt":"2027-01-01T00:00:00Z","historyHidden":false}]}"""
        val state = HrmsJsonParser.parseSquad(raw)!!
        assertFalse(state.settings.employeeFeedPosting)
        assertEquals("fixture-notice",state.notifications.single().id)
        assertTrue(state.notifications.single().read)
        assertEquals("2027-01-01T00:00:00Z", state.notifications.single().archivedAt)
    }
    @Test fun parsesRestoredNotificationAndExplicitFeedPermission() {
        val state=HrmsJsonParser.parseSquad("""{"settings":{"employeeFeedPosting":true},"notifications":[{"id":"fixture-notice","archivedAt":null,"read":true}]}""")!!
        assertTrue(state.settings.employeeFeedPosting)
        assertEquals("",state.notifications.single().archivedAt)
    }
    @Test fun mediaUploadUsesFlatContract() {
        val media=HrmsJsonParser.parseUploadedMedia("""{"id":"fixture-media","mime":"image/png"}""")!!
        assertEquals("fixture-media",media.id)
        assertEquals("image/png",media.mime)
    }
}
