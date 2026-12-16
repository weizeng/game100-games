package com.game100.center.ui

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import com.game100.center.R
import com.game100.center.model.GameItem

class ScenicAdapter(private val play: (GameItem) -> Unit) :
    ListAdapter<GameItem, ScenicAdapter.Holder>(object : DiffUtil.ItemCallback<GameItem>() {
        override fun areItemsTheSame(a: GameItem, b: GameItem) = a.id == b.id
        override fun areContentsTheSame(a: GameItem, b: GameItem) = a == b
    }) {
    class Holder(view: View) : RecyclerView.ViewHolder(view) {
        val image: ImageView = view.findViewById(R.id.scenic_photo)
        val name: TextView = view.findViewById(R.id.scenic_name)
        val info: TextView = view.findViewById(R.id.scenic_info)
    }

    private data class Photo(val image: Int, val place: String, val search: String, val credit: String)
    private val photos = mapOf(
        "yuanmingyuan" to Photo(R.drawable.scenic_yuanmingyuan, "北京 · 圆明园福海", "圆明园福海",
            "Wanlin Li · CC BY 3.0\ncommons.wikimedia.org/?curid=71434593\ncreativecommons.org/licenses/by/3.0/"),
        "gugong" to Photo(R.drawable.scenic_gugong, "北京 · 景山南望故宫", "北京故宫博物院",
            "Pixelflake · CC BY-SA 3.0\ncommons.wikimedia.org/?curid=19989908\ncreativecommons.org/licenses/by-sa/3.0/"),
        "gulangyu" to Photo(R.drawable.scenic_gulangyu, "厦门 · 鼓浪屿", "厦门鼓浪屿",
            "-森屿- · CC BY 2.5\ncommons.wikimedia.org/?curid=153078225\ncreativecommons.org/licenses/by/2.5/"),
        "changan" to Photo(R.drawable.scenic_changan, "西安 · 大明宫丹凤门遗址保护展示建筑", "西安大明宫丹凤门遗址",
            "xiquinhosilva · CC BY 2.0\ncommons.wikimedia.org/?curid=158595972\ncreativecommons.org/licenses/by/2.0/"),
        "mogao" to Photo(R.drawable.scenic_mogao, "敦煌 · 莫高窟九层楼", "敦煌莫高窟九层楼",
            "慕尼黑啤酒 · CC BY-SA 3.0\ncommons.wikimedia.org/?curid=44245000\ncreativecommons.org/licenses/by-sa/3.0/"),
        "zhuozheng" to Photo(R.drawable.scenic_zhuozheng, "苏州 · 拙政园见山楼", "苏州拙政园",
            "ScareCriterion12 · CC BY-SA 4.0\ncommons.wikimedia.org/?curid=180041771\ncreativecommons.org/licenses/by-sa/4.0/"),
        "xihu" to Photo(R.drawable.scenic_xihu, "杭州 · 西湖", "杭州西湖",
            "Takashishin · CC BY 4.0\ncommons.wikimedia.org/?curid=184763887\ncreativecommons.org/licenses/by/4.0/"),
        "fenghuang" to Photo(R.drawable.scenic_fenghuang, "湘西 · 凤凰古城", "湖南凤凰古城虹桥",
            "Vera & Jean-Christophe · CC BY-SA 2.0\ncommons.wikimedia.org/?curid=89191338\ncreativecommons.org/licenses/by-sa/2.0/"),
    )

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =
        Holder(LayoutInflater.from(parent.context).inflate(R.layout.item_scenic, parent, false))

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val game = getItem(position)
        val photo = photos[game.id]
        holder.name.text = game.name
        holder.itemView.setOnClickListener { play(game) }
        holder.itemView.contentDescription = "进入漫游，${game.name}"
        holder.image.setImageResource(photo?.image ?: 0)
        holder.image.contentDescription = photo?.place
        holder.info.visibility = if (photo == null) View.GONE else View.VISIBLE
        holder.info.setOnClickListener {
            if (photo == null) return@setOnClickListener
            val context = it.context
            val image = ImageView(context).apply {
                setImageResource(photo.image)
                adjustViewBounds = true
                contentDescription = photo.place
            }
            AlertDialog.Builder(context)
                .setTitle(photo.place)
                .setMessage("实景摄影 · ${photo.credit}")
                .setView(image)
                .setPositiveButton("开始漫游") { _, _ -> play(game) }
                .setNeutralButton("实地地图") { _, _ ->
                    val uri = Uri.parse("geo:0,0?q=" + Uri.encode(photo.search))
                    try {
                        context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (_: ActivityNotFoundException) {
                        Toast.makeText(context, "未安装地图应用，可在漫游内查看离线图", Toast.LENGTH_LONG).show()
                    }
                }
                .setNegativeButton("关闭", null)
                .show()
        }
    }
}
