package com.game100.center.ui

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView
import com.game100.center.R
import com.game100.center.data.GameCollections

/** 8 大主题歌单卡片适配器：horizontalRail=true 时固定 226dp 宽供发现页横滑，false 时自适应双列网格。 */
class CollectionAdapter(
    private val horizontalRail: Boolean,
    private val onClick: (GameCollections.CollectionView) -> Unit,
) : RecyclerView.Adapter<CollectionAdapter.VH>() {

    private var items: List<GameCollections.CollectionView> = emptyList()

    fun submit(list: List<GameCollections.CollectionView>) {
        items = list
        notifyDataSetChanged()
    }

    inner class VH(v: View) : RecyclerView.ViewHolder(v) {
        val cardBg: View = v.findViewById(R.id.col_card_bg)
        val emoji: TextView = v.findViewById(R.id.col_emoji)
        val count: TextView = v.findViewById(R.id.col_count)
        val title: TextView = v.findViewById(R.id.col_title)
        val subtitle: TextView = v.findViewById(R.id.col_subtitle)
        val previewIcons: TextView = v.findViewById(R.id.col_preview_icons)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
        val v = LayoutInflater.from(parent.context).inflate(R.layout.item_collection_card, parent, false)
        if (horizontalRail) {
            val density = parent.context.resources.displayMetrics.density
            val lp = v.layoutParams ?: RecyclerView.LayoutParams(
                (226 * density).toInt(),
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
            lp.width = (226 * density).toInt()
            v.layoutParams = lp
        }
        UiMotion.press(v, 0.97f)
        return VH(v)
    }

    override fun getItemCount(): Int = items.size

    override fun onBindViewHolder(h: VH, position: Int) {
        val col = items[position]
        val ctx = h.itemView.context
        h.cardBg.background = GameAdapter.collectionBackground(ctx, col.spec.colorHex)
        h.emoji.text = col.spec.emoji
        h.count.text = "${col.count} 款"
        h.title.text = col.spec.title
        h.subtitle.text = col.spec.subtitle
        h.previewIcons.text = col.previewIcons.joinToString("  ")
        h.itemView.contentDescription = "${col.spec.title}，共 ${col.count} 款，${col.spec.subtitle}"
        h.itemView.setOnClickListener { onClick(col) }
    }
}
