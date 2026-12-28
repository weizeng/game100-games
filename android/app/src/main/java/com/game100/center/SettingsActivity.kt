package com.game100.center

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import com.google.android.material.appbar.MaterialToolbar
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.game100.center.data.GameRepository
import com.game100.center.data.UserData
import com.game100.center.net.AppUpdater
import com.game100.center.ui.FeedbackDialog
import com.game100.center.ui.UiMotion
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class SettingsActivity : AppCompatActivity() {

    private lateinit var repo: GameRepository

    @SuppressLint("SetTextI18n")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_settings)
        repo = GameRepository(this)
        findViewById<MaterialToolbar>(R.id.settings_toolbar).setNavigationOnClickListener { finish() }

        bindGameSource()

        val userData = UserData(this)
        val etNick = findViewById<EditText>(R.id.et_nickname)
        etNick.setText(userData.getNickname())
        findViewById<Button>(R.id.btn_save_nickname).setOnClickListener {
            userData.setNickname(etNick.text.toString())
            etNick.setText(userData.getNickname())
            Toast.makeText(this, R.string.saved, Toast.LENGTH_SHORT).show()
        }

        findViewById<Button>(R.id.btn_feedback).setOnClickListener {
            FeedbackDialog.show(this, gameId = null)
        }

        findViewById<TextView>(R.id.tv_version).text =
            getString(R.string.version_full, BuildConfig.VERSION_NAME, BuildConfig.VERSION_CODE)

        val btnCheck = findViewById<Button>(R.id.btn_check_update)
        // 应用商店渠道（play / cn）不自更新，按钮改为"去商店更新"
        if (!BuildConfig.SELF_UPDATE) btnCheck.text = "去商店更新"
        btnCheck.setOnClickListener {
            btnCheck.isEnabled = false
            Toast.makeText(this, getString(R.string.checking_update), Toast.LENGTH_SHORT).show()
            AppUpdater.checkNow(
                this,
                onResult = { info ->
                    btnCheck.isEnabled = true
                    if (info != null && AppUpdater.hasUpdate(info)) {
                        AppUpdater.showUpdateFlow(this, info)
                    } else {
                        Toast.makeText(this, getString(R.string.already_latest), Toast.LENGTH_SHORT).show()
                    }
                },
                onError = { err ->
                    btnCheck.isEnabled = true
                    Toast.makeText(this, getString(R.string.check_failed, err), Toast.LENGTH_LONG).show()
                }
            )
        }

        findViewById<Button>(R.id.btn_clear).setOnClickListener {
            AlertDialog.Builder(this)
                .setTitle(R.string.clear_cache)
                .setMessage("将删除全部已下载游戏（含内置游戏），确定吗？")
                .setPositiveButton(R.string.delete) { _, _ ->
                    lifecycleScope.launch(Dispatchers.IO) {
                        repo.clearAllDownloads()
                        withContext(Dispatchers.Main) {
                            Toast.makeText(this@SettingsActivity, "已清除", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
                .setNegativeButton(R.string.cancel, null)
                .show()
        }
        val content = findViewById<android.view.ViewGroup>(android.R.id.content)
        UiMotion.bindButtons(content)
        UiMotion.enterPage(content)
    }

    private fun bindGameSource() {
        val section = findViewById<View>(R.id.section_game_source)
        if (!BuildConfig.SELF_UPDATE || !BuildConfig.ONLINE_CATALOG) {
            section.visibility = View.GONE
            return
        }

        val customUrl = repo.getManifestUrl()
            .takeUnless { it == GameRepository.DEFAULT_MANIFEST_URL }
            .orEmpty()
        findViewById<TextView>(R.id.tv_game_source).setText(
            if (customUrl.isBlank()) R.string.game_source_official else R.string.game_source_custom_active
        )

        val editor = findViewById<View>(R.id.game_source_editor)
        val etUrl = findViewById<EditText>(R.id.et_url)
        etUrl.setText(customUrl)
        val toggle = findViewById<Button>(R.id.btn_custom_source)
        toggle.setOnClickListener {
            val opening = editor.visibility != View.VISIBLE
            editor.visibility = if (opening) View.VISIBLE else View.GONE
            toggle.setText(if (opening) R.string.game_source_collapse else R.string.game_source_customize)
        }
        findViewById<Button>(R.id.btn_save).setOnClickListener {
            repo.setManifestUrl(etUrl.text.toString().trim().ifBlank { GameRepository.DEFAULT_MANIFEST_URL })
            Toast.makeText(this, R.string.saved, Toast.LENGTH_SHORT).show()
            finish()
        }
        findViewById<Button>(R.id.btn_default).setOnClickListener { etUrl.text.clear() }
    }
}
