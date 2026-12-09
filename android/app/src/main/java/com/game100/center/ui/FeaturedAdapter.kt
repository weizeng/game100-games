package com.game100.center.ui

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import com.game100.center.R
import com.game100.center.data.UserData
import com.game100.center.model.GameItem
import com.game100.center.net.ReviewSync

/** v6.0 顶部舞台横幅轮播（推荐 / 新上架 / 继续玩），支持卡片进详情 + 右下角一键秒开。 */
class FeaturedAdapter(
    private val onClick: (GameItem) -> Unit,
    private val onPlay: ((GameItem) -> Unit)? = null,
    private val kickerOf: (GameItem) -> String = { g ->
        when {
            g.hasUpdate -> "刚升级"
            g.isNew -> "今日新鲜"
            g.isPremium -> "精选"
            else -> g.category
        }
    },
) : ListAdapter<GameItem, FeaturedAdapter.VH>(GameAdapter.DIFF) {

    fun submit(items: List<GameItem>) = submitList(items)

    inner class VH(v: View) : RecyclerView.ViewHolder(v) {
        val bg: View = v.findViewById(R.id.feat_bg)
        val kicker: TextView = v.findViewById(R.id.feat_kicker)
        val name: TextView = v.findViewById(R.id.feat_name)
        val desc: TextView = v.findViewById(R.id.feat_desc)
        val icon: TextView = v.findViewById(R.id.feat_icon)
        val meta: TextView = v.findViewById(R.id.feat_meta)
        val playBtn: TextView = v.findViewById(R.id.feat_play_btn)
        val effects: ArcadeBackdropView = v.findViewById(R.id.feat_effects)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
        val v = LayoutInflater.from(parent.context).inflate(R.layout.item_featured, parent, false)
        UiMotion.press(v, 0.97f, tilt = true)
        return VH(v).also {
            it.effects.bindIcon(it.icon)
            UiMotion.press(it.playBtn)
        }
    }

    override fun onBindViewHolder(h: VH, position: Int) {
        val item = getItem(position)
        val ctx = h.itemView.context
        h.bg.background = GameAdapter.featuredBackground(ctx, item.color)
        h.kicker.text = kickerOf(item)
        h.kicker.visibility = View.VISIBLE
        h.name.text = item.name
        h.desc.text = item.desc.ifBlank { item.category }
        h.icon.text = item.icon

        val summary = ReviewSync.cachedSummaryOf(item.id)
        val best = UserData(ctx).getBestScore(item.id)
        h.meta.text = buildString {
            append(item.category)
            if (summary != null && summary.count > 0) {
                append(" · ★ ").append(String.format("%.1f", summary.avgRating))
            } else if (best > 0) {
                append(" · 🏆 ").append(best)
            } else {
                append(" · ").append(item.studio)
            }
        }

        h.playBtn.text = when {
            item.hasUpdate -> "⬆ 更新"
            item.canDownload -> "⬇ 下载"
            else -> "▶ 秒开"
        }
        h.playBtn.setOnClickListener { (onPlay ?: onClick).invoke(item) }
        h.itemView.setOnClickListener { onClick(item) }
    }

    override fun onViewDetachedFromWindow(holder: VH) {
        UiMotion.reset(holder.itemView)
        UiMotion.reset(holder.playBtn)
        super.onViewDetachedFromWindow(holder)
    }
}
