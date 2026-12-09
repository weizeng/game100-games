package com.game100.center.ui

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import com.game100.center.R
import com.game100.center.data.GameCollections
import com.game100.center.data.UserData
import com.game100.center.model.GameItem
import com.game100.center.net.ReviewSync

/** v6.0 3 列游戏卡片适配器：智能展示分类、个人最高分、全服口碑与置顶/收藏角标。 */
class GameRowAdapter(
    private val onClick: (GameItem) -> Unit,
    private val onAction: (GameItem) -> Unit,
    private val onLongClick: (GameItem) -> Unit
) : ListAdapter<GameItem, GameRowAdapter.VH>(GameAdapter.DIFF) {
    private val revealed = mutableSetOf<String>()

    fun submit(items: List<GameItem>) = submitList(items)

    inner class VH(v: View) : RecyclerView.ViewHolder(v) {
        val iconBg: View = v.findViewById(R.id.row_icon_bg)
        val icon: TextView = v.findViewById(R.id.row_icon)
        val name: TextView = v.findViewById(R.id.row_name)
        val sub: TextView = v.findViewById(R.id.row_sub)
        val rating: TextView = v.findViewById(R.id.row_rating)
        val action: TextView = v.findViewById(R.id.row_action)
        val studio: TextView = v.findViewById(R.id.row_studio)
        val cornerBadge: TextView = v.findViewById(R.id.row_corner_badge)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
        val v = LayoutInflater.from(parent.context).inflate(R.layout.item_game_row, parent, false)
        return VH(v).also {
            UiMotion.press(v, 0.97f)
            UiMotion.press(it.action)
        }
    }

    override fun onBindViewHolder(h: VH, position: Int) {
        UiMotion.reset(h.icon)
        val item = getItem(position)
        val ctx = h.itemView.context
        val userData = UserData(ctx)
        h.icon.text = item.icon
        h.iconBg.background = GameAdapter.tileBackground(ctx, item.color, sizeDp = 68f, radiusDp = 20f)
        h.name.text = item.name
        StudioUi.bindCardBadge(h.studio, item.studio)

        // 右上角微标：置顶 > 收藏 > 新上架
        val isPinned = userData.isPinned(item.id)
        val isFav = userData.isFavorite(item.id)
        when {
            isPinned -> {
                h.cornerBadge.visibility = View.VISIBLE
                h.cornerBadge.text = "📌"
                h.cornerBadge.setTextColor(ctx.getColor(R.color.accent))
            }
            isFav -> {
                h.cornerBadge.visibility = View.VISIBLE
                h.cornerBadge.text = "♥"
                h.cornerBadge.setTextColor(ctx.getColor(R.color.badge_red))
            }
            item.isNew -> {
                h.cornerBadge.visibility = View.VISIBLE
                h.cornerBadge.text = "NEW"
                h.cornerBadge.setTextColor(ctx.getColor(R.color.mint))
            }
            else -> h.cornerBadge.visibility = View.GONE
        }

        // 第一辅助行：不再千篇一律写“已下载”，优先展示版本更新、下载体积或分类
        val bestScore = userData.getBestScore(item.id)
        val subText = when {
            item.hasUpdate -> "⬆ v${item.installedVersion} → v${item.remote?.version ?: item.installedVersion}"
            item.canDownload -> {
                val kb = ((item.remote?.size ?: 0L) / 1024L).coerceAtLeast(1L)
                "⬇ ${kb}KB · ${item.category}"
            }
            else -> item.category
        }
        h.sub.text = subText

        // 第二辅助行（固定单行高度，网格整齐对齐）：全服口碑 > 本机高分战绩 > 个人评分 > 品类风味短签
        val community = ReviewSync.cachedSummaryOf(item.id)
        val localRating = userData.getRating(item.id)
        h.rating.visibility = View.VISIBLE
        when {
            community != null && community.count > 0 -> {
                h.rating.text = if (bestScore > 0) {
                    String.format("★ %.1f · 🏆 %d", community.avgRating, bestScore)
                } else {
                    String.format("★ %.1f (%d)", community.avgRating, community.count)
                }
                h.rating.setTextColor(ctx.getColor(R.color.accent))
                h.rating.contentDescription = "全服评分 ${community.avgRating} 分，${community.count} 人评价"
            }
            bestScore > 0 -> {
                h.rating.text = "🏆 纪录 $bestScore"
                h.rating.setTextColor(ctx.getColor(R.color.mint))
                h.rating.contentDescription = "本机最高纪录 $bestScore 分"
            }
            localRating > 0 -> {
                h.rating.text = "★".repeat(localRating) + "☆".repeat(5 - localRating)
                h.rating.setTextColor(ctx.getColor(R.color.accent))
                h.rating.contentDescription = "你的评分：$localRating 星"
            }
            else -> {
                h.rating.text = if (item.isPremium) "🔥 殿堂精选" else GameCollections.shortFlavorOf(item)
                h.rating.setTextColor(ctx.getColor(if (item.isPremium) R.color.accent else R.color.text_dim))
                h.rating.contentDescription = null
            }
        }

        val actionText = when {
            item.hasUpdate -> "更新"
            item.canDownload -> ctx.getString(R.string.download)
            else -> "开玩"
        }
        h.action.text = when {
            item.hasUpdate -> "⬆ $actionText"
            item.canDownload -> "⬇ $actionText"
            else -> "▶ $actionText"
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
        h.action.contentDescription = "${item.name}，$actionText"
        h.action.setOnClickListener { onAction(item) }

        h.itemView.setOnClickListener { onClick(item) }
        h.itemView.setOnLongClickListener { onLongClick(item); true }
    }

    override fun onViewAttachedToWindow(holder: VH) {
        super.onViewAttachedToWindow(holder)
        val position = holder.bindingAdapterPosition
        if (position in 0 until minOf(itemCount, 6) && revealed.add(getItem(position).id)) {
            UiMotion.enter(holder.icon, position * 35L)
        }
    }

    override fun onViewDetachedFromWindow(holder: VH) {
        UiMotion.reset(holder.icon)
        UiMotion.reset(holder.itemView)
        UiMotion.reset(holder.action)
        super.onViewDetachedFromWindow(holder)
    }
}
