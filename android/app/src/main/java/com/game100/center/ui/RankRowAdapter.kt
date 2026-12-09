package com.game100.center.ui

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView
import com.game100.center.R
import com.game100.center.data.HomeRecommend
import com.game100.center.model.GameItem

/** 全服热榜 & 个人高分战绩榜通用行适配器（金银铜冠徽章 + 一键开玩）。 */
class RankRowAdapter(
    private val onClick: (GameItem) -> Unit,
    private val onAction: (GameItem) -> Unit,
) : RecyclerView.Adapter<RankRowAdapter.VH>() {

    private var items: List<HomeRecommend.RankedGame> = emptyList()

    fun submit(list: List<HomeRecommend.RankedGame>) {
        items = list
        notifyDataSetChanged()
    }

    inner class VH(v: View) : RecyclerView.ViewHolder(v) {
        val rankNum: TextView = v.findViewById(R.id.rank_num)
        val iconBg: View = v.findViewById(R.id.rank_icon_bg)
        val icon: TextView = v.findViewById(R.id.rank_icon)
        val name: TextView = v.findViewById(R.id.rank_name)
        val meta: TextView = v.findViewById(R.id.rank_meta)
        val action: TextView = v.findViewById(R.id.rank_action)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
        val v = LayoutInflater.from(parent.context).inflate(R.layout.item_rank_row, parent, false)
        UiMotion.press(v, 0.98f)
        return VH(v).also { UiMotion.press(it.action) }
    }

    override fun getItemCount(): Int = items.size

    override fun onBindViewHolder(h: VH, position: Int) {
        val entry = items[position]
        val item = entry.item
        val ctx = h.itemView.context

        when (entry.rank) {
            1 -> {
                h.rankNum.text = "🥇"
                h.rankNum.textSize = 20f
                h.rankNum.background = null
            }
            2 -> {
                h.rankNum.text = "🥈"
                h.rankNum.textSize = 20f
                h.rankNum.background = null
            }
            3 -> {
                h.rankNum.text = "🥉"
                h.rankNum.textSize = 20f
                h.rankNum.background = null
            }
            else -> {
                h.rankNum.text = entry.rank.toString()
                h.rankNum.textSize = 13.5f
                h.rankNum.setBackgroundResource(R.drawable.pill_dark)
                h.rankNum.setTextColor(ctx.getColor(R.color.text_secondary))
            }
        }

        h.icon.text = item.icon
        h.iconBg.background = GameAdapter.tileBackground(ctx, item.color, sizeDp = 50f, radiusDp = 15f)
        h.name.text = item.name
        h.meta.text = "${entry.metricBadge} · ${item.category} · ${item.studio}"

        h.action.text = when {
            item.hasUpdate -> "⬆ 更新"
            item.canDownload -> "⬇ 下载"
            else -> "▶ 开玩"
        }
        h.action.setBackgroundResource(when {
            item.hasUpdate -> R.drawable.pill_update
            item.canDownload -> R.drawable.pill_download
            else -> R.drawable.pill_action
        })
        h.action.setTextColor(ctx.getColor(when {
            item.hasUpdate -> R.color.pink_ink
            item.canDownload -> R.color.cyan_ink
            else -> R.color.coin_ink
        }))
        h.action.setOnClickListener { onAction(item) }
        h.itemView.setOnClickListener { onClick(item) }
    }
}
