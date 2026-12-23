@NativeClass({ protocols: [UIScrollViewDelegate] } as any)
export class ScrollDelegate extends NSObject {
  onScroll: (y: number) => void

  static new(): ScrollDelegate {
    return <ScrollDelegate>super.new()
  }

  scrollViewDidScroll(scrollView: UIScrollView) {
    this.onScroll?.(scrollView.contentOffset.y)
  }
}
